import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarRange, LayoutDashboard } from "lucide-react";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { BoardView } from "@/components/work-items/board-view";
import type { BoardItem } from "@/components/work-items/board-card";
import { ViewToolbar, type SavedViewOption } from "@/components/work-items/view-toolbar";
import { requireTeamRole } from "@/lib/authz";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { getTeamMentionCandidates } from "@/lib/work-items";
import { connectDB } from "@/lib/mongodb";
import { WorkItem, type WorkItemDoc } from "@/models/WorkItem";
import { Team, type TeamDoc } from "@/models/Team";
import { Member } from "@/models/Member";
import { Customer } from "@/models/Customer";
import { Initiative, type InitiativeDoc } from "@/models/Initiative";
import { SavedView } from "@/models/SavedView";
import { labelForTeam, getWorkItemTemplateDefs } from "@/lib/work-item-templates";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/status-categories";
import { decodeViewConfig, buildFilterQuery } from "@/lib/work-item-views";

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { teamId } = await params;
  const { view } = await searchParams;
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
              : "Viewing the Board requires at least Team Viewer access."
          }
        />
    );
  }

  await connectDB();
  const team = await Team.findById(teamId).lean<TeamDoc>();
  if (!team) {
    return (
      
        <ForbiddenState title="Team not found" message="This Team doesn't exist or was removed." />
    );
  }

  // Team.primaryWorkItemType, not a hardcoded constant — this exact page and
  // the KanbanBoard/BacklogList components below are unchanged from Phase 5
  // (Dev/Task); Support (Ticket) reuses them with zero new board code.
  const workItemType = team.primaryWorkItemType;
  const templates = await getWorkItemTemplateDefs(authz.member.organizationId);
  const typeLabel = labelForTeam(team, templates);
  const isTicket = templates.find((t) => t.key === workItemType)?.requiresCustomer ?? workItemType === "ticket";

  const config = decodeViewConfig(view);

  const [items, workflow, teamMembers, allCustomers, initiatives, sprints, labelOptions, savedViews] =
    await Promise.all([
      WorkItem.find({ teamId, type: workItemType, ...buildFilterQuery(config.filters) })
        .sort({ order: 1, createdAt: 1 })
        .lean<WorkItemDoc[]>(),
      getEffectiveWorkflow(teamId, workItemType),
      getTeamMentionCandidates(teamId),
      isTicket
        ? Customer.find({ organizationId: authz.member.organizationId }, "name").sort({ name: 1 }).lean()
        : Promise.resolve([]),
      Initiative.find({ organizationId: authz.member.organizationId, teamId: null }, "name")
        .sort({ name: 1 })
        .lean(),
      team.sprintsEnabled
        ? Initiative.find({ teamId }).sort({ startDate: 1 }).lean<InitiativeDoc[]>()
        : Promise.resolve([]),
      WorkItem.distinct("labels", { teamId, type: workItemType }) as Promise<string[]>,
      SavedView.find({
        teamId,
        type: workItemType,
        $or: [{ visibility: "team" }, { visibility: "self", createdBy: authz.member._id }],
      })
        .sort({ name: 1 })
        .lean(),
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

  // Board columns are always status — filtering is the only View control
  // that applies here (ViewToolbar's showSortAndGroup={false} below); sort
  // is drag-managed via `order`, and "group by" would mean a different
  // column dimension entirely, a bigger visual rework than this pass covers.
  const fieldOptions = {
    status: workflow.statuses.map((s) => ({ value: s.key, label: s.label })),
    priority: PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] })),
    assignee: teamMembers.map((m) => ({ value: m.id, label: m.name })),
    reporter: teamMembers.map((m) => ({ value: m.id, label: m.name })),
    labels: labelOptions.filter(Boolean).map((l) => ({ value: l, label: l })),
    customerId: allCustomers.map((c) => ({ value: String(c._id), label: c.name as string })),
    initiativeId: initiatives.map((i) => ({ value: String(i._id), label: i.name as string })),
    teamInitiativeId: sprints.map((s) => ({ value: String(s._id), label: s.name as string })),
  };

  const boardItems: BoardItem[] = items.map((item) => ({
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
    customerName: item.customerId ? customerMap.get(String(item.customerId)) ?? null : null,
    isEpic: Boolean(item.isEpic),
  }));

  const canEdit = authz.role !== "viewer";

  return (
    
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
          <div className="flex items-center gap-2">
            <Link
              href={`/teams/${teamId}/dashboard`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-panel px-3 text-xs font-semibold text-ink shadow-2xs transition-colors hover:bg-muted"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            {team.sprintsEnabled && (
              <Link
                href={`/initiatives?team=${teamId}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-panel px-3 text-xs font-semibold text-ink shadow-2xs transition-colors hover:bg-muted"
              >
                <CalendarRange className="h-3.5 w-3.5" />
                Sprints
              </Link>
            )}
          </div>
        </div>

        <ViewToolbar
          teamId={teamId}
          type={workItemType}
          fieldOptions={fieldOptions}
          showSortAndGroup={false}
          initialViews={savedViews.map((v) => ({
            id: String(v._id),
            name: v.name as string,
            visibility: v.visibility as "self" | "team",
            config: v.config as SavedViewOption["config"],
            mine: String(v.createdBy) === String(authz.member._id),
          }))}
        />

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
  );
}
