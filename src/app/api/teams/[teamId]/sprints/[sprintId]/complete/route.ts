import { NextRequest, NextResponse } from "next/server";
import { requireTeamRole } from "@/lib/authz";
import { completeSprint } from "@/lib/sprints";

// BD-4: completing a Sprint rolls every incomplete item to the next planned
// Sprint (or the backlog) — see src/lib/sprints.ts for the full rollover +
// audit-trail behavior.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; sprintId: string }> }
) {
  const { teamId, sprintId } = await params;
  const authz = await requireTeamRole(teamId, "member");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const error = await completeSprint(teamId, sprintId, authz.member._id);
  if (error) {
    return NextResponse.json({ error }, { status: error === "Sprint not found." ? 404 : 400 });
  }
  return NextResponse.json({ ok: true });
}
