import { redirect } from "next/navigation";
import Link from "next/link";
import mongoose from "mongoose";
import { ArrowLeft, LineChart as LineChartIcon, Download } from "lucide-react";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { SprintHeader } from "@/components/sprints/sprint-header";
import { SprintItemMover, type MoverItem } from "@/components/sprints/sprint-item-mover";
import { BurndownChart } from "@/components/sprints/burndown-chart";
import { BoardView } from "@/components/work-items/board-view";
import type { BoardItem } from "@/components/work-items/board-card";
import { requireTeamRole } from "@/lib/authz";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { resolveStatusMeta } from "@/components/work-items/status-pill";
import { connectDB } from "@/lib/mongodb";
import { Team, type TeamDoc } from "@/models/Team";
import { Sprint, type SprintDoc } from "@/models/Sprint";
import { WorkItem, type WorkItemDoc } from "@/models/WorkItem";
import { Member } from "@/models/Member";
import { computeBurndown } from "@/lib/sprint-reports";
import { labelForTeam } from "@/lib/work-item-templates";

export default async function SprintDetailPage({
  params,
}: {
  params: Promise<{ teamId: string; sprintId: string }>;
}) {
  const { teamId, sprintId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");

  if (!authz.ok && authz.status === 401) {
    redirect("/login");
  }
  if (!authz.ok) {
    return (
      
        <ForbiddenState
          title={authz.status === 404 ? "Team not found" : "You don't have access to this Team"}
          message={
            authz.status === 404
              ? "This Team doesn't exist or was removed."
              : "Viewing this Sprint requires at least Team Viewer access."
          }
        />
    );
  }

  if (!mongoose.isValidObjectId(sprintId)) {
    return (
      
        <ForbiddenState title="Sprint not found" message="This Sprint doesn't exist or was removed." />
    );
  }

  await connectDB();
  const [team, sprint] = await Promise.all([
    Team.findById(teamId).lean<TeamDoc>(),
    Sprint.findOne({ _id: sprintId, teamId }).lean<SprintDoc>(),
  ]);

  if (!team || !sprint) {
    return (
      
        <ForbiddenState title="Sprint not found" message="This Sprint doesn't exist or was removed." />
    );
  }

  const workItemType = team.primaryWorkItemType;
  const typeLabel = labelForTeam(team);
  const canManage = authz.role === "member" || authz.role === "admin";

  const [sprintItems, backlogItems, workflow, burndown] = await Promise.all([
    WorkItem.find({ teamId, type: workItemType, sprintId: sprint._id })
      .sort({ order: 1, createdAt: 1 })
      .lean<WorkItemDoc[]>(),
    sprint.status !== "completed"
      ? WorkItem.find({ teamId, type: workItemType, sprintId: null }).sort({ order: 1 }).lean<WorkItemDoc[]>()
      : Promise.resolve([]),
    getEffectiveWorkflow(teamId, workItemType),
    sprint.status !== "planned" ? computeBurndown(sprint) : Promise.resolve({ totalItems: 0, points: [] }),
  ]);

  const assigneeIds = [...new Set(sprintItems.map((i) => i.assignee).filter(Boolean).map(String))];
  const assignees = assigneeIds.length
    ? await Member.find({ _id: { $in: assigneeIds } }, "name").lean()
    : [];
  const assigneeMap = new Map(assignees.map((a) => [String(a._id), a.name as string]));

  const boardItems: BoardItem[] = sprintItems.map((item) => ({
    id: String(item._id),
    key: item.key,
    title: item.title,
    status: item.status,
    priority: item.priority as BoardItem["priority"],
    assigneeName: item.assignee ? assigneeMap.get(String(item.assignee)) ?? null : null,
    labels: item.labels ?? [],
    dueDate: item.dueDate ? new Date(item.dueDate).toISOString() : null,
    order: item.order ?? 0,
    createdAt: new Date(item.createdAt).toISOString(),
    isEpic: Boolean(item.isEpic),
  }));

  function toMoverItem(item: WorkItemDoc): MoverItem {
    const statusMeta = resolveStatusMeta(workflow.statuses, item.status);
    return {
      id: String(item._id),
      title: item.title,
      statusLabel: statusMeta.label,
      statusCategory: statusMeta.category,
    };
  }

  return (
    
      <div className="space-y-6">
        <Link
          href={`/teams/${teamId}/sprints`}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
        >
          <ArrowLeft className="h-3 w-3" /> {team.name} Sprints
        </Link>

        <SprintHeader
          teamId={teamId}
          sprintId={sprintId}
          name={sprint.name}
          goal={sprint.goal}
          startDate={sprint.startDate.toISOString()}
          endDate={sprint.endDate.toISOString()}
          status={sprint.status}
          canManage={canManage}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <BoardView
              teamId={teamId}
              itemHrefBase={`/teams/${teamId}/work-items`}
              columns={workflow.statuses}
              transitions={workflow.transitions}
              initialItems={boardItems}
              canEdit={canManage && sprint.status !== "completed"}
              itemLabel={typeLabel}
            />
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-panel p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  <LineChartIcon className="h-3.5 w-3.5" />
                  Burndown
                </div>
                {sprint.status !== "planned" && (
                  <a
                    href={`/api/teams/${teamId}/sprints/${sprintId}/export`}
                    className="flex items-center gap-1 text-[11px] font-medium text-slate hover:text-primary"
                    title="Export burndown as CSV"
                  >
                    <Download className="h-3 w-3" /> CSV
                  </a>
                )}
              </div>
              {sprint.status === "planned" ? (
                <p className="text-xs text-slate">Burndown appears once this Sprint starts.</p>
              ) : (
                <BurndownChart points={burndown.points} totalItems={burndown.totalItems} />
              )}
            </div>

            <div className="rounded-lg border border-border bg-panel p-4 shadow-xs">
              <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate">
                Sprint Items
              </div>
              <SprintItemMover
                teamId={teamId}
                sprintId={sprintId}
                itemHrefBase={`/teams/${teamId}/work-items`}
                initialSprintItems={sprintItems.map(toMoverItem)}
                initialBacklog={backlogItems.map(toMoverItem)}
                disabled={!canManage || sprint.status === "completed"}
              />
            </div>
          </div>
        </div>
      </div>
  );
}
