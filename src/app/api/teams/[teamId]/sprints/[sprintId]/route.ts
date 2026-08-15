import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { Sprint } from "@/models/Sprint";
import { WorkItem } from "@/models/WorkItem";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; sprintId: string }> }
) {
  const { teamId, sprintId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  await connectDB();
  const sprint = await Sprint.findOne({ _id: sprintId, teamId }).lean();
  if (!sprint) {
    return NextResponse.json({ error: "Sprint not found." }, { status: 404 });
  }
  return NextResponse.json({ sprint });
}

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  goal: z.string().trim().max(500).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

// Editing dates/name/goal is only meaningful before a Sprint starts —
// once active or completed, its planned window is history, not a draft.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; sprintId: string }> }
) {
  const { teamId, sprintId } = await params;
  const authz = await requireTeamRole(teamId, "member");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  await connectDB();
  const sprint = await Sprint.findOne({ _id: sprintId, teamId });
  if (!sprint) {
    return NextResponse.json({ error: "Sprint not found." }, { status: 404 });
  }
  if (sprint.status !== "planned") {
    return NextResponse.json({ error: "Only a planned Sprint can be edited." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  if (parsed.data.name !== undefined) sprint.name = parsed.data.name;
  if (parsed.data.goal !== undefined) sprint.goal = parsed.data.goal;
  if (parsed.data.startDate !== undefined) {
    const d = new Date(parsed.data.startDate);
    if (Number.isNaN(d.getTime())) return NextResponse.json({ error: "Invalid start date." }, { status: 400 });
    sprint.startDate = d;
  }
  if (parsed.data.endDate !== undefined) {
    const d = new Date(parsed.data.endDate);
    if (Number.isNaN(d.getTime())) return NextResponse.json({ error: "Invalid end date." }, { status: 400 });
    sprint.endDate = d;
  }
  if (sprint.endDate <= sprint.startDate) {
    return NextResponse.json({ error: "End date must be after start date." }, { status: 400 });
  }

  await sprint.save();
  return NextResponse.json({ sprint });
}

// A planned Sprint with nothing assigned to it can be deleted outright; a
// Sprint that ever went active carries real history (items, a burndown) —
// deleting it would orphan that record, so it's not offered.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; sprintId: string }> }
) {
  const { teamId, sprintId } = await params;
  const authz = await requireTeamRole(teamId, "member");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  await connectDB();
  const sprint = await Sprint.findOne({ _id: sprintId, teamId });
  if (!sprint) {
    return NextResponse.json({ error: "Sprint not found." }, { status: 404 });
  }
  if (sprint.status !== "planned") {
    return NextResponse.json({ error: "Only a planned Sprint can be deleted." }, { status: 400 });
  }
  const assigned = await WorkItem.exists({ teamId, sprintId: sprint._id });
  if (assigned) {
    return NextResponse.json(
      { error: "Move every item off this Sprint before deleting it." },
      { status: 400 }
    );
  }

  await sprint.deleteOne();
  return NextResponse.json({ ok: true });
}
