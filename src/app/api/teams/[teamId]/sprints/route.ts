import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { Team } from "@/models/Team";
import { Sprint } from "@/models/Sprint";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  await connectDB();
  const sprints = await Sprint.find({ teamId }).sort({ startDate: 1 }).lean();
  return NextResponse.json({ sprints });
}

const createSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required.").max(80),
    goal: z.string().trim().max(500).optional(),
    startDate: z.string(),
    endDate: z.string(),
  })
  .refine((data) => new Date(data.endDate) > new Date(data.startDate), {
    message: "End date must be after start date.",
    path: ["endDate"],
  });

// Roles & Permissions Matrix: "Create/manage sprints — Team Member (if
// Project Lead)." No Project Lead concept exists in this codebase, so this
// is interpreted as plain Team Member+ — same tier as Work Item creation,
// documented here the same way Phase 6/8 recorded other ambiguous-matrix calls.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "member");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  await connectDB();
  const team = await Team.findById(teamId).lean<{ sprintsEnabled: boolean }>();
  if (!team) {
    return NextResponse.json({ error: "Team not found." }, { status: 404 });
  }
  if (!team.sprintsEnabled) {
    return NextResponse.json(
      { error: "This Team hasn't turned on Sprints yet — a Team Admin can enable it in Work Item Configuration." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  const startDate = new Date(parsed.data.startDate);
  const endDate = new Date(parsed.data.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return NextResponse.json({ error: "Invalid start or end date." }, { status: 400 });
  }

  const sprint = await Sprint.create({
    organizationId: authz.member.organizationId,
    teamId,
    name: parsed.data.name,
    goal: parsed.data.goal ?? "",
    startDate,
    endDate,
    createdBy: authz.member._id,
  });

  return NextResponse.json({ sprint }, { status: 201 });
}
