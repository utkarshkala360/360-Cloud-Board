import { NextResponse } from "next/server";
import { requireTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { Team, type TeamDoc } from "@/models/Team";
import { computeVelocity } from "@/lib/sprint-reports";
import { csvResponse } from "@/lib/csv";

// RP-5: CSV export of the Team's velocity data (RP-2), same computeVelocity()
// result the VelocityChart on the Sprints page renders, serialized as CSV.
export async function GET(request: Request, { params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  await connectDB();
  const team = await Team.findById(teamId).lean<TeamDoc>();
  if (!team) {
    return NextResponse.json({ error: "Team not found." }, { status: 404 });
  }

  const velocity = await computeVelocity(teamId);

  const rows: unknown[][] = [
    [`Velocity — ${team.name}`],
    [],
    ["Sprint", "Completed At", "Items Completed"],
    ...velocity.map((v) => [v.sprintName, v.completedAt.slice(0, 10), v.count]),
  ];

  const filename = `velocity-${team.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`;
  return csvResponse(filename, rows);
}
