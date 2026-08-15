import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTeamRole } from "@/lib/authz";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { connectDB } from "@/lib/mongodb";
import { Workflow } from "@/models/Workflow";
import { STATUS_CATEGORIES } from "@/lib/status-categories";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const type = (request.nextUrl.searchParams.get("type") || "task").toLowerCase();
  const workflow = await getEffectiveWorkflow(teamId, type);
  return NextResponse.json({ workflow, type });
}

const statusSchema = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_]+$/, "Status key must be lowercase letters, numbers, or underscores."),
  label: z.string().trim().min(1).max(60),
  category: z.enum(STATUS_CATEGORIES),
});

const putSchema = z.object({
  type: z.string().trim().toLowerCase().min(1).max(40),
  statuses: z.array(statusSchema).min(1, "At least one status is required."),
  transitions: z.array(z.object({ from: z.string(), to: z.string() })),
});

// Team Admin (or Org Admin, inherited) only — WF-1.
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "admin");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = putSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid workflow." },
      { status: 400 }
    );
  }
  const { type, statuses, transitions } = parsed.data;

  const keys = new Set(statuses.map((s) => s.key));
  if (keys.size !== statuses.length) {
    return NextResponse.json({ error: "Status keys must be unique." }, { status: 400 });
  }
  for (const t of transitions) {
    if (!keys.has(t.from) || !keys.has(t.to)) {
      return NextResponse.json(
        { error: "Transitions can only reference defined statuses." },
        { status: 400 }
      );
    }
  }

  await connectDB();
  const workflow = await Workflow.findOneAndUpdate(
    { teamId, type },
    { teamId, type, statuses, transitions },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return NextResponse.json({ workflow });
}
