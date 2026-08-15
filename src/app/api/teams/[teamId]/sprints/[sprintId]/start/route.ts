import { NextRequest, NextResponse } from "next/server";
import { requireTeamRole } from "@/lib/authz";
import { startSprint } from "@/lib/sprints";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; sprintId: string }> }
) {
  const { teamId, sprintId } = await params;
  const authz = await requireTeamRole(teamId, "member");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const error = await startSprint(teamId, sprintId);
  if (error) {
    return NextResponse.json({ error }, { status: error === "Sprint not found." ? 404 : 400 });
  }
  return NextResponse.json({ ok: true });
}
