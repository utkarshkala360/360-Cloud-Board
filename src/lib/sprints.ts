import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Sprint, type SprintDoc } from "@/models/Sprint";
import { WorkItem } from "@/models/WorkItem";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { resolveStatusMeta } from "@/components/work-items/status-pill";
import { recordFieldChanges } from "@/lib/work-item-history";

export async function getActiveSprint(teamId: string): Promise<SprintDoc | null> {
  await connectDB();
  return Sprint.findOne({ teamId, status: "active" }).lean<SprintDoc>();
}

/**
 * BD-4: starting a Sprint requires no other Sprint already active on this
 * Team — the standard single-active-sprint Scrum rule. Returns null on
 * success, or an error message to surface to the caller.
 */
export async function startSprint(teamId: string, sprintId: string): Promise<string | null> {
  await connectDB();
  const sprint = await Sprint.findOne({ _id: sprintId, teamId });
  if (!sprint) return "Sprint not found.";
  if (sprint.status !== "planned") return "Only a planned Sprint can be started.";

  const alreadyActive = await Sprint.exists({ teamId, status: "active" });
  if (alreadyActive) return "This Team already has an active Sprint — complete it first.";

  sprint.status = "active";
  await sprint.save();
  return null;
}

/**
 * BD-4: completing a Sprint moves every incomplete item (status category !==
 * "done") to the next planned Sprint for this Team (earliest startDate) if
 * one exists, else back to the backlog (sprintId: null). Completed items
 * stay assigned to the closed Sprint — that's what makes velocity
 * (src/lib/sprint-reports.ts) a plain count query instead of a snapshot.
 */
export async function completeSprint(
  teamId: string,
  sprintId: string,
  actorId: string | mongoose.Types.ObjectId
): Promise<string | null> {
  await connectDB();
  const sprint = await Sprint.findOne({ _id: sprintId, teamId });
  if (!sprint) return "Sprint not found.";
  if (sprint.status !== "active") return "Only an active Sprint can be completed.";

  const items = await WorkItem.find({ teamId, sprintId: sprint._id }).lean<
    { _id: mongoose.Types.ObjectId; type: string; status: string }[]
  >();

  if (items.length > 0) {
    const combos = new Map<string, string>();
    for (const item of items) combos.set(item.type, item.type);
    const workflowByType = new Map(
      await Promise.all(
        [...combos.keys()].map(async (type) => [type, await getEffectiveWorkflow(teamId, type)] as const)
      )
    );

    const incompleteItems = items.filter((item) => {
      const workflow = workflowByType.get(item.type)!;
      return resolveStatusMeta(workflow.statuses, item.status).category !== "done";
    });

    if (incompleteItems.length > 0) {
      const nextSprint = await Sprint.findOne({ teamId, status: "planned" })
        .sort({ startDate: 1 })
        .lean<SprintDoc>();
      const nextSprintId = nextSprint ? nextSprint._id : null;

      await WorkItem.updateMany(
        { _id: { $in: incompleteItems.map((i) => i._id) } },
        { sprintId: nextSprintId }
      );

      // Rollover is a real planning event, not display metadata (unlike
      // `order`) — recorded the same way a manual sprintId edit would be,
      // just attributed to whoever clicked "Complete Sprint" (CT-1).
      await Promise.all(
        incompleteItems.map((item) =>
          recordFieldChanges({
            workItemId: item._id,
            teamId,
            memberId: actorId,
            diffs: [
              {
                field: "sprintId",
                oldValue: String(sprint._id),
                newValue: nextSprintId ? String(nextSprintId) : null,
              },
            ],
          })
        )
      );
    }
  }

  sprint.status = "completed";
  await sprint.save();
  return null;
}
