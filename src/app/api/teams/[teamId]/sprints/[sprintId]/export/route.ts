import { NextResponse } from "next/server";
import { requireTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { Sprint, type SprintDoc } from "@/models/Sprint";
import { computeBurndown } from "@/lib/sprint-reports";
import { csvResponse } from "@/lib/csv";

// RP-5: CSV export of a Sprint's burndown data (RP-1), computed the exact
// same way the chart on the Sprint detail page is (computeBurndown) — this
// route just serializes the same result as CSV instead of feeding it to
// BurndownChart.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ teamId: string; sprintId: string }> }
) {
  const { teamId, sprintId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  await connectDB();
  const sprint = await Sprint.findOne({ _id: sprintId, teamId }).lean<SprintDoc>();
  if (!sprint) {
    return NextResponse.json({ error: "Sprint not found." }, { status: 404 });
  }

  const burndown = sprint.status !== "planned" ? await computeBurndown(sprint) : { totalItems: 0, points: [] };

  const rows: unknown[][] = [
    [`Burndown — ${sprint.name}`],
    ["Total items", burndown.totalItems],
    [],
    ["Date", "Remaining", "Ideal"],
    ...burndown.points.map((p) => [p.date.slice(0, 10), p.remaining, p.ideal]),
  ];

  const filename = `burndown-${sprint.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`;
  return csvResponse(filename, rows);
}
