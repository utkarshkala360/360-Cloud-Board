import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarRange } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { BoardView } from "@/components/work-items/board-view";
import type { BoardItem } from "@/components/work-items/board-card";
import { requireTeamRole } from "@/lib/authz";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { connectDB } from "@/lib/mongodb";
import { WorkItem, type WorkItemDoc } from "@/models/WorkItem";
import { Team, type TeamDoc } from "@/models/Team";
import { Member } from "@/models/Member";
import { Customer } from "@/models/Customer";
import { labelForTeam } from "@/lib/work-item-templates";

export default async function BoardPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "viewer");

  if (!authz.ok && authz.status === 401) {
    redirect("/login");
  }

  if (!authz.ok) {
    return (
      <AppShell>
        <ForbiddenState
          title={authz.status === 404 ? "Team not found" : "You don't have access to this Team"}
          message={
            authz.status === 404
              ? "This Team doesn't exist or was removed."
              : "Viewing the Board requires at least Team Viewer access."
          }
        />
      </AppShell>
    );
  }

  await connectDB();
  const team = await Team.findById(teamId).lean<TeamDoc>();
  if (!team) {
    return (
      <AppShell>
        <ForbiddenState title="Team not found" message="This Team doesn't exist or was removed." />
      </AppShell>
    );
  }

  // Team.primaryWorkItemType, not a hardcoded constant — this exact page and
  // the KanbanBoard/BacklogList components below are unchanged from Phase 5
  // (Dev/Task); Support (Ticket) reuses them with zero new board code.
  const workItemType = team.primaryWorkItemType;
  const typeLabel = labelForTeam(team);
  const isTicket = workItemType === "ticket";

  const [items, workflow] = await Promise.all([
    WorkItem.find({ teamId, type: workItemType })
      .sort({ order: 1, createdAt: 1 })
      .lean<WorkItemDoc[]>(),
    getEffectiveWorkflow(teamId, workItemType),
  ]);

  const assigneeIds = [...new Set(items.map((i) => i.assignee).filter(Boolean).map(String))];
  const customerIds = isTicket
    ? [...new Set(items.map((i) => i.customerId).filter(Boolean).map(String))]
    : [];
  const [assignees, customers] = await Promise.all([
    assigneeIds.length ? Member.find({ _id: { $in: assigneeIds } }, "name").lean() : Promise.resolve([]),
    customerIds.length ? Customer.find({ _id: { $in: customerIds } }, "name").lean() : Promise.resolve([]),
  ]);
  const assigneeMap = new Map(assignees.map((a) => [String(a._id), a.name as string]));
  const customerMap = new Map(customers.map((c) => [String(c._id), c.name as string]));

  const boardItems: BoardItem[] = items.map((item) => ({
    id: String(item._id),
    title: item.title,
    status: item.status,
    priority: item.priority as BoardItem["priority"],
    assigneeName: item.assignee ? assigneeMap.get(String(item.assignee)) ?? null : null,
    labels: item.labels ?? [],
    dueDate: item.dueDate ? new Date(item.dueDate).toISOString() : null,
    order: item.order ?? 0,
    createdAt: new Date(item.createdAt).toISOString(),
    customerName: item.customerId ? customerMap.get(String(item.customerId)) ?? null : null,
  }));

  const canEdit = authz.role !== "viewer";

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <Link
              href={`/teams/${teamId}/work-items`}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
            >
              <ArrowLeft className="h-3 w-3" />
              {team.name} {typeLabel}s
            </Link>
            <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-ink">
              {team.name} · Board
            </h1>
            <p className="mt-1 text-xs text-slate">
              {boardItems.length} {typeLabel.toLowerCase()}{boardItems.length === 1 ? "" : "s"}
            </p>
          </div>
          {team.sprintsEnabled && (
            <Link
              href={`/teams/${teamId}/sprints`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-panel px-3 text-xs font-semibold text-ink shadow-2xs transition-colors hover:bg-muted"
            >
              <CalendarRange className="h-3.5 w-3.5" />
              Sprints
            </Link>
          )}
        </div>

        <BoardView
          teamId={teamId}
          itemHrefBase={`/teams/${teamId}/work-items`}
          columns={workflow.statuses}
          transitions={workflow.transitions}
          initialItems={boardItems}
          canEdit={canEdit}
          itemLabel={typeLabel}
        />
      </div>
    </AppShell>
  );
}
