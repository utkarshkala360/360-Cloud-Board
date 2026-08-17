import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import { requireTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { WorkItem } from "@/models/WorkItem";
import { Team } from "@/models/Team";
import { Customer } from "@/models/Customer";
import { Initiative } from "@/models/Initiative";
import { getEffectiveWorkflow, isValidStatus } from "@/lib/workflow";
import { getFieldDefs, validateCustomFieldValues } from "@/lib/custom-fields";
import { PRIORITIES } from "@/lib/status-categories";
import { getTemplateDef, getWorkItemTemplateDefs } from "@/lib/work-item-templates";
import { nextCreateOrder } from "@/lib/ordering";
import { nextWorkItemSeq, formatWorkItemKey } from "@/lib/work-item-key";
import { validateSubtaskParent } from "@/lib/work-item-subtasks";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const type = request.nextUrl.searchParams.get("type");
  await connectDB();
  const query: Record<string, unknown> = { teamId };
  if (type) query.type = type.toLowerCase();

  const workItems = await WorkItem.find(query).sort({ updatedAt: -1 }).lean();
  return NextResponse.json({ workItems });
}

const createSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  description: z.string().max(20000).optional(),
  type: z.string().trim().toLowerCase().min(1).max(40).default("task"),
  status: z.string().trim().optional(),
  priority: z.enum(PRIORITIES).default("medium"),
  assignee: z.string().nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  dueDate: z.string().nullable().optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
  customerId: z.string().nullable().optional(),
  initiativeId: z.string().nullable().optional(),
  teamInitiativeId: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
});

// Team Member and above may create Work Items (Roles & Permissions Matrix).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "member");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }
  const data = parsed.data;

  const workflow = await getEffectiveWorkflow(teamId, data.type);
  const status = data.status || workflow.statuses[0]?.key;
  if (!status || !isValidStatus(workflow, status)) {
    return NextResponse.json(
      { error: "Invalid status for this Work Item type." },
      { status: 400 }
    );
  }

  let customFields: Record<string, unknown> = {};
  if (data.customFields && Object.keys(data.customFields).length > 0) {
    const defs = await getFieldDefs(teamId, data.type);
    const validated = validateCustomFieldValues(defs, data.customFields);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    customFields = validated.values;
  }

  let dueDate: Date | null = null;
  if (data.dueDate) {
    const parsedDate = new Date(data.dueDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: "Invalid due date." }, { status: 400 });
    }
    dueDate = parsedDate;
  }

  // WT-1: linking a Customer is optional even for a template with
  // requiresCustomer (Phase 16, Design 3) — a Work Item can always stand on
  // its own without linking to a Customer or any other module. When a
  // customerId IS given, it's still validated at the API boundary (schema
  // stays generic for every type, ORG-4). `requiresCustomer` is looked up
  // against the live WorkItemTemplateDef registry instead of a hardcoded
  // `type === "ticket"` check — any Org-Admin-added template gets the same
  // treatment with zero new code.
  const templates = await getWorkItemTemplateDefs(authz.member.organizationId);
  const requiresCustomer = getTemplateDef(data.type, templates)?.requiresCustomer ?? false;
  let customerId: string | null = null;
  if (requiresCustomer && data.customerId) {
    if (!mongoose.isValidObjectId(data.customerId)) {
      return NextResponse.json({ error: "That Customer doesn't exist." }, { status: 400 });
    }
    await connectDB();
    const customer = await Customer.findOne({
      _id: data.customerId,
      organizationId: authz.member.organizationId,
    }).lean();
    if (!customer) {
      return NextResponse.json({ error: "That Customer doesn't exist." }, { status: 400 });
    }
    customerId = data.customerId;
  }

  await connectDB();

  // ORG-5: Initiative is optional but, if given, must be a real Org-level
  // Initiative — same "validate at the API boundary" pattern as customerId.
  let initiativeId: string | null = null;
  if (data.initiativeId) {
    if (!mongoose.isValidObjectId(data.initiativeId)) {
      return NextResponse.json({ error: "That Initiative doesn't exist." }, { status: 400 });
    }
    const initiative = await Initiative.findOne({
      _id: data.initiativeId,
      organizationId: authz.member.organizationId,
    }).lean();
    if (!initiative) {
      return NextResponse.json({ error: "That Initiative doesn't exist." }, { status: 400 });
    }
    initiativeId = data.initiativeId;
  }

  // BD-3: optional Team-run-Initiative (formerly Sprint) assignment at
  // creation — validated at the API boundary the same way
  // customerId/initiativeId are (ORG-4). A closed one isn't a valid target
  // for new work. Phase 16 (Design 2): queries Initiative{teamId,...}
  // instead of the deleted Sprint model.
  let teamInitiativeId: string | null = null;
  if (data.teamInitiativeId) {
    if (!mongoose.isValidObjectId(data.teamInitiativeId)) {
      return NextResponse.json({ error: "That Sprint doesn't exist." }, { status: 400 });
    }
    const sprint = await Initiative.findOne({ _id: data.teamInitiativeId, teamId }).lean<{
      sprintStatus: string;
    }>();
    if (!sprint) {
      return NextResponse.json({ error: "That Sprint doesn't exist." }, { status: 400 });
    }
    if (sprint.sprintStatus === "completed") {
      return NextResponse.json({ error: "Can't assign a new item to a completed Sprint." }, { status: 400 });
    }
    teamInitiativeId = data.teamInitiativeId;
  }

  // Sub-tasks: optional, validated the same way customerId/initiativeId are
  // — the API boundary, not the schema (ORG-4).
  let parentId: string | null = null;
  if (data.parentId) {
    const validated = await validateSubtaskParent(teamId, data.parentId);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    parentId = data.parentId;
  }

  const existingOrders = await WorkItem.find({ teamId, type: data.type }, "order").lean<
    { order: number }[]
  >();

  const team = await Team.findById(teamId, "slug").lean<{ slug: string }>();
  const seq = await nextWorkItemSeq(teamId);
  const key = formatWorkItemKey(team!.slug, seq);

  const workItem = await WorkItem.create({
    organizationId: authz.member.organizationId,
    teamId,
    type: data.type,
    key,
    title: data.title,
    description: data.description ?? "",
    status,
    priority: data.priority,
    assignee: data.assignee || null,
    reporter: authz.member._id,
    labels: data.labels ?? [],
    dueDate,
    customFields,
    customerId,
    initiativeId,
    teamInitiativeId,
    parentId,
    order: nextCreateOrder(existingOrders.map((o) => o.order)),
  });

  return NextResponse.json({ workItem }, { status: 201 });
}
