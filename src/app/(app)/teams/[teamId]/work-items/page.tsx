import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, ClipboardList, ArrowLeft, CalendarClock, Columns3 } from "lucide-react";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { StatusPill, resolveStatusMeta } from "@/components/work-items/status-pill";
import { PriorityBadge } from "@/components/work-items/priority-badge";
import { ViewToolbar, type SavedViewOption } from "@/components/work-items/view-toolbar";
import { requireTeamRole } from "@/lib/authz";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { getTeamMentionCandidates } from "@/lib/work-items";
import { connectDB } from "@/lib/mongodb";
import { WorkItem, type WorkItemDoc } from "@/models/WorkItem";
import { Team, type TeamDoc } from "@/models/Team";
import { Member } from "@/models/Member";
import { Customer } from "@/models/Customer";
import { Initiative } from "@/models/Initiative";
import { Sprint } from "@/models/Sprint";
import { SavedView } from "@/models/SavedView";
import { labelForTeam } from "@/lib/work-item-templates";
import { fullDateTimeTitle } from "@/lib/format-date";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/status-categories";
import {
  decodeViewConfig,
  buildFilterQuery,
  applySort,
  applyGroupBy,
  type GroupByField,
} from "@/lib/work-item-views";

function formatDueDate(date: Date | null | undefined) {
  if (!date) return null;
  const isOverdue = new Date(date) < new Date();
  return {
    text: new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    title: fullDateTimeTitle(date),
    isOverdue,
  };
}

export default async function WorkItemsListPage({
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
              : "Viewing Work Items requires at least Team Viewer access."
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

  // A Team's Work Item type is config (Team.primaryWorkItemType), not a
  // hardcoded page constant — this is what let Support (Ticket) reuse this
  // exact page with zero new code (Phase 6 / ORG-4).
  const workItemType = team.primaryWorkItemType;
  const typeLabel = labelForTeam(team);
  const isTicket = workItemType === "ticket";

  const config = decodeViewConfig(view);

  const [
    filteredItems,
    unfilteredCount,
    workflow,
    teamMembers,
    customers,
    initiatives,
    sprints,
    labelOptions,
    savedViews,
  ] = await Promise.all([
    WorkItem.find({ teamId, type: workItemType, ...buildFilterQuery(config.filters) })
      .sort({ updatedAt: -1 })
      .lean<WorkItemDoc[]>(),
    WorkItem.countDocuments({ teamId, type: workItemType }),
    getEffectiveWorkflow(teamId, workItemType),
    getTeamMentionCandidates(teamId),
    isTicket
      ? Customer.find({ organizationId: authz.member.organizationId }, "name").sort({ name: 1 }).lean()
      : Promise.resolve([]),
    Initiative.find({ organizationId: authz.member.organizationId }, "name").sort({ name: 1 }).lean(),
    team.sprintsEnabled ? Sprint.find({ teamId }).sort({ startDate: 1 }).lean() : Promise.resolve([]),
    WorkItem.distinct("labels", { teamId, type: workItemType }) as Promise<string[]>,
    SavedView.find({
      teamId,
      type: workItemType,
      $or: [{ visibility: "team" }, { visibility: "self", createdBy: authz.member._id }],
    })
      .sort({ name: 1 })
      .lean(),
  ]);

  const assigneeIds = [...new Set(filteredItems.map((i) => i.assignee).filter(Boolean).map(String))];
  const assignees =
    assigneeIds.length > 0
      ? await Member.find({ _id: { $in: assigneeIds } }, "name email").lean()
      : [];
  const assigneeMap = new Map(assignees.map((a) => [String(a._id), a]));
  const customerMap = new Map(customers.map((c) => [String(c._id), c.name as string]));
  const initiativeMap = new Map(initiatives.map((i) => [String(i._id), i.name as string]));
  const memberNames = Object.fromEntries(teamMembers.map((m) => [m.id, m.name]));

  const statusRank = Object.fromEntries(workflow.statuses.map((s, i) => [s.key, i]));
  const sorted = applySort(
    filteredItems.map((i) => ({
      ...i,
      _id: i._id,
      assignee: i.assignee ? String(i.assignee) : null,
      dueDate: i.dueDate ?? null,
    })),
    config.sort,
    { statusRank, memberNames }
  );

  function labelForGroup(field: GroupByField, value: string | null): string {
    if (!value) return "None";
    if (field === "status") return resolveStatusMeta(workflow.statuses, value).label;
    if (field === "priority") return PRIORITY_LABEL[value as keyof typeof PRIORITY_LABEL] ?? value;
    if (field === "assignee") return memberNames[value] ?? "Unknown";
    if (field === "customerId") return customerMap.get(value) ?? "Unknown";
    if (field === "initiativeId") return initiativeMap.get(value) ?? "Unknown";
    if (field === "sprintId") return sprints.find((s) => String(s._id) === value)?.name ?? "Unknown";
    return value;
  }

  const groups = applyGroupBy(sorted, config.groupBy, labelForGroup);

  const canCreate = authz.role !== "viewer";

  const fieldOptions = {
    status: workflow.statuses.map((s) => ({ value: s.key, label: s.label })),
    priority: PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] })),
    assignee: teamMembers.map((m) => ({ value: m.id, label: m.name })),
    reporter: teamMembers.map((m) => ({ value: m.id, label: m.name })),
    labels: labelOptions.filter(Boolean).map((l) => ({ value: l, label: l })),
    customerId: customers.map((c) => ({ value: String(c._id), label: c.name as string })),
    initiativeId: initiatives.map((i) => ({ value: String(i._id), label: i.name as string })),
    sprintId: sprints.map((s) => ({ value: String(s._id), label: s.name as string })),
  };

  function renderRow(item: (typeof sorted)[number]) {
    const statusMeta = resolveStatusMeta(workflow.statuses, item.status);
    const assignee = item.assignee ? assigneeMap.get(item.assignee) : null;
    const due = formatDueDate(item.dueDate as Date | null);

    return (
      <tr key={String(item._id)} className="border-b border-border last:border-0 hover:bg-surface/50">
        <td className="px-4 py-3">
          <Link
            href={`/teams/${teamId}/work-items/${item._id}`}
            className="font-mono text-xs text-slate hover:text-primary"
          >
            {item.key}
          </Link>
        </td>
        <td className="px-4 py-3">
          <Link
            href={`/teams/${teamId}/work-items/${item._id}`}
            className="font-medium text-ink hover:text-primary"
          >
            {item.title}
          </Link>
          {item.labels && item.labels.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {item.labels.map((label) => (
                <span
                  key={label}
                  className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-slate"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </td>
        <td className="px-4 py-3">
          <StatusPill label={statusMeta.label} category={statusMeta.category} />
        </td>
        <td className="px-4 py-3">
          <PriorityBadge priority={item.priority} />
        </td>
        {isTicket && (
          <td className="px-4 py-3">
            {item.customerId ? (
              <Link
                href={`/customers/${item.customerId}`}
                className="text-xs font-medium text-primary hover:text-primary-hover"
              >
                {customerMap.get(String(item.customerId)) ?? "—"}
              </Link>
            ) : (
              <span className="text-xs text-slate">—</span>
            )}
          </td>
        )}
        <td className="px-4 py-3">
          {assignee ? (
            <div className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[9px] font-semibold text-primary">
                {assignee.name
                  .split(" ")
                  .map((p: string) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="text-xs text-ink">{assignee.name}</span>
            </div>
          ) : (
            <span className="text-xs text-slate">Unassigned</span>
          )}
        </td>
        <td className="px-4 py-3">
          {due ? (
            <span
              className={`inline-flex items-center gap-1 text-xs ${
                due.isOverdue ? "font-medium text-status-blocked" : "text-slate"
              }`}
              title={due.title}
            >
              <CalendarClock className="h-3 w-3" />
              {due.text}
            </span>
          ) : (
            <span className="text-xs text-slate">—</span>
          )}
        </td>
      </tr>
    );
  }

  return (

      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/work-items"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
            >
              <ArrowLeft className="h-3 w-3" />
              All Teams
            </Link>
            <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-ink">
              {team.name} · {typeLabel}s
            </h1>
            <p className="mt-1 text-xs text-slate">
              {sorted.length} {typeLabel.toLowerCase()}
              {sorted.length === 1 ? "" : "s"}
              {sorted.length !== unfilteredCount && ` (filtered from ${unfilteredCount})`}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start">
            <Link
              href={`/teams/${teamId}/board`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-panel px-3 text-xs font-semibold text-ink shadow-2xs transition-colors hover:bg-muted"
            >
              <Columns3 className="h-3.5 w-3.5" />
              Board
            </Link>
            {canCreate && (
              <Link
                href={`/teams/${teamId}/work-items/new`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                New {typeLabel}
              </Link>
            )}
          </div>
        </div>

        <ViewToolbar
          teamId={teamId}
          type={workItemType}
          fieldOptions={fieldOptions}
          initialViews={savedViews.map((v) => ({
            id: String(v._id),
            name: v.name as string,
            visibility: v.visibility as "self" | "team",
            config: v.config as SavedViewOption["config"],
            mine: String(v.createdBy) === String(authz.member._id),
          }))}
        />

        {unfilteredCount === 0 ? (
          <div className="rounded-xl border border-border bg-panel p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
              <ClipboardList className="h-7 w-7" />
            </div>
            <h2 className="font-heading text-lg font-bold text-ink">No {typeLabel.toLowerCase()}s yet</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate">
              {canCreate
                ? `Create the first ${typeLabel} for this Team to get started.`
                : "Nothing has been created on this Team yet."}
            </p>
            {canCreate && (
              <Link
                href={`/teams/${teamId}/work-items/new`}
                className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                New {typeLabel}
              </Link>
            )}
          </div>
        ) : sorted.length === 0 ? (
          <div className="rounded-xl border border-border bg-panel p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-slate mb-4">
              <ClipboardList className="h-7 w-7" />
            </div>
            <h2 className="font-heading text-lg font-bold text-ink">No matches</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate">
              No {typeLabel.toLowerCase()}s match the current filters. Try widening them.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.key}>
                {group.label && (
                  <div className="mb-2 flex items-center gap-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate">
                      {group.label}
                    </h2>
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-slate">
                      {group.items.length}
                    </span>
                  </div>
                )}
                <div className="overflow-hidden rounded-lg border border-border bg-panel shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-surface/60 text-[11px] font-semibold uppercase tracking-wider text-slate">
                          <th className="px-4 py-2.5 font-semibold">Key</th>
                          <th className="px-4 py-2.5 font-semibold">Title</th>
                          <th className="px-4 py-2.5 font-semibold">Status</th>
                          <th className="px-4 py-2.5 font-semibold">Priority</th>
                          {isTicket && <th className="px-4 py-2.5 font-semibold">Customer</th>}
                          <th className="px-4 py-2.5 font-semibold">Assignee</th>
                          <th className="px-4 py-2.5 font-semibold">Due</th>
                        </tr>
                      </thead>
                      <tbody>{group.items.map(renderRow)}</tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}
