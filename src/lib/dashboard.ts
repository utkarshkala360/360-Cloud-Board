import "server-only";
import { connectDB } from "@/lib/mongodb";
import { WorkItem } from "@/models/WorkItem";
import { Team, type TeamDoc } from "@/models/Team";
import { Member } from "@/models/Member";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { PRIORITIES, type Priority } from "@/lib/status-categories";

export type TeamStats = {
  teamId: string;
  teamName: string;
  total: number;
  open: number;
  closed: number;
  overdue: number;
};

export type AssigneeStats = {
  assigneeId: string | null;
  assigneeName: string;
  total: number;
  open: number;
  closed: number;
};

export type DashboardData = {
  total: number;
  open: number;
  closed: number;
  overdue: number;
  byPriority: Record<Priority, number>;
  perTeam: TeamStats[];
  byAssignee: AssigneeStats[];
};

function emptyByPriority(): Record<Priority, number> {
  return { low: 0, medium: 0, high: 0, urgent: 0 };
}

/**
 * DB-1: open vs. closed counts, items by priority, items overdue — per
 * Team and aggregated — using the ORG-7 normalized status categories so the
 * numbers are comparable across Teams with entirely different local status
 * sets. "Open" is every category except `done`; "closed" is `done`.
 * "Overdue" is `dueDate` in the past on anything not yet `done`.
 *
 * `teamIds` is the caller's already-authorized scope (every Team the
 * requesting Member has at least Viewer on) — this function does no authz
 * of its own, matching how every other data-layer helper in this codebase
 * assumes the route/page already called requireTeamRole (Non-Negotiable #9).
 */
export async function computeDashboard(params: {
  organizationId: unknown;
  teamIds: string[];
  initiativeId?: string | null;
}): Promise<DashboardData> {
  await connectDB();

  const teams = params.teamIds.length
    ? await Team.find({ _id: { $in: params.teamIds } }, "name").lean<Pick<TeamDoc, "_id" | "name">[]>()
    : [];
  const teamNameById = new Map(teams.map((t) => [String(t._id), t.name]));

  const query: Record<string, unknown> = {
    organizationId: params.organizationId,
    teamId: { $in: params.teamIds },
  };
  if (params.initiativeId) query.initiativeId = params.initiativeId;

  const items = params.teamIds.length
    ? await WorkItem.find(query, "teamId type status priority dueDate assignee").lean<
        {
          teamId: unknown;
          type: string;
          status: string;
          priority: Priority;
          dueDate: Date | null;
          assignee: unknown;
        }[]
      >()
    : [];

  const combos = new Map<string, { teamId: string; type: string }>();
  for (const item of items) {
    const teamId = String(item.teamId);
    combos.set(`${teamId}|${item.type}`, { teamId, type: item.type });
  }
  const workflowByCombo = new Map(
    await Promise.all(
      [...combos.entries()].map(
        async ([key, c]) => [key, await getEffectiveWorkflow(c.teamId, c.type)] as const
      )
    )
  );

  const now = new Date();
  const statsByTeam = new Map<string, TeamStats>();
  for (const teamId of params.teamIds) {
    statsByTeam.set(teamId, {
      teamId,
      teamName: teamNameById.get(teamId) ?? "Unknown Team",
      total: 0,
      open: 0,
      closed: 0,
      overdue: 0,
    });
  }

  const assigneeIds = [...new Set(items.map((i) => i.assignee).filter(Boolean).map(String))];
  const assigneeMembers = assigneeIds.length
    ? await Member.find({ _id: { $in: assigneeIds } }, "name").lean<{ _id: unknown; name: string }[]>()
    : [];
  const assigneeNameById = new Map(assigneeMembers.map((m) => [String(m._id), m.name]));

  const byPriority = emptyByPriority();
  const statsByAssignee = new Map<string, AssigneeStats>();
  let total = 0;
  let open = 0;
  let closed = 0;
  let overdue = 0;

  for (const item of items) {
    const teamId = String(item.teamId);
    const workflow = workflowByCombo.get(`${teamId}|${item.type}`);
    const statusMeta = workflow?.statuses.find((s) => s.key === item.status);
    const category = statusMeta?.category ?? "todo";
    const isDone = category === "done";
    const isOverdue = !isDone && !!item.dueDate && new Date(item.dueDate) < now;

    total += 1;
    if (isDone) closed += 1;
    else open += 1;
    if (isOverdue) overdue += 1;
    if (item.priority in byPriority) byPriority[item.priority] += 1;

    const teamStats = statsByTeam.get(teamId);
    if (teamStats) {
      teamStats.total += 1;
      if (isDone) teamStats.closed += 1;
      else teamStats.open += 1;
      if (isOverdue) teamStats.overdue += 1;
    }

    // RP-4: items-by-assignee — "unassigned" is its own bucket (key ""),
    // sorted to the end regardless of count, same treatment the Saved Views
    // UNASSIGNED sentinel gives it elsewhere (work-item-views.ts).
    const assigneeKey = item.assignee ? String(item.assignee) : "";
    let assigneeStats = statsByAssignee.get(assigneeKey);
    if (!assigneeStats) {
      assigneeStats = {
        assigneeId: assigneeKey || null,
        assigneeName: assigneeKey ? (assigneeNameById.get(assigneeKey) ?? "Unknown Member") : "Unassigned",
        total: 0,
        open: 0,
        closed: 0,
      };
      statsByAssignee.set(assigneeKey, assigneeStats);
    }
    assigneeStats.total += 1;
    if (isDone) assigneeStats.closed += 1;
    else assigneeStats.open += 1;
  }

  const byAssignee = [...statsByAssignee.values()].sort((a, b) => {
    if (a.assigneeId === null) return 1;
    if (b.assigneeId === null) return -1;
    return b.total - a.total || a.assigneeName.localeCompare(b.assigneeName);
  });

  return {
    total,
    open,
    closed,
    overdue,
    byPriority,
    perTeam: [...statsByTeam.values()].sort((a, b) => a.teamName.localeCompare(b.teamName)),
    byAssignee,
  };
}

export { PRIORITIES };
