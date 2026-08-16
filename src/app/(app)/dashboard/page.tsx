import { redirect } from "next/navigation";
import { CheckCircle2, Clock, AlertTriangle, Layers, Download } from "lucide-react";
import { StatTile } from "@/components/dashboard/stat-tile";
import { PriorityBreakdown } from "@/components/dashboard/priority-breakdown";
import { TeamBreakdownTable } from "@/components/dashboard/team-breakdown-table";
import { AssigneeBreakdownTable } from "@/components/dashboard/assignee-breakdown-table";
import { CycleTimeTable } from "@/components/dashboard/cycle-time-table";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { getCurrentMember } from "@/lib/get-current-member";
import { listMemberTeamsWithRoles } from "@/lib/teams";
import { computeDashboard } from "@/lib/dashboard";
import { computeCycleTime } from "@/lib/cycle-time";
import { connectDB } from "@/lib/mongodb";
import { Initiative } from "@/models/Initiative";

// DB-1/DB-2: the Org-wide dashboard. Org Admins see every Team they have
// (which, via MB-2 inheritance, is every Team in the Org) by default; a
// Team Member sees their own Team by default and can only ever switch
// between Teams they actually have a role on — never a Team-boundary leak,
// same rule requireTeamRole enforces everywhere else (Non-Negotiable #4/#9).
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string; initiative?: string }>;
}) {
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }

  const { team: teamParam, initiative: initiativeParam } = await searchParams;

  const accessible = await listMemberTeamsWithRoles(member);
  const accessibleTeams = accessible.map((a) => ({ id: String(a.team._id), name: a.team.name }));
  const accessibleIds = new Set(accessibleTeams.map((t) => t.id));

  const isOrgAdmin = member.orgRole === "org_admin";
  const defaultTeamParam = isOrgAdmin ? "all" : accessibleTeams[0]?.id ?? "all";
  const selectedTeamParam =
    teamParam && (teamParam === "all" || accessibleIds.has(teamParam)) ? teamParam : defaultTeamParam;

  const teamIds =
    selectedTeamParam === "all" ? accessibleTeams.map((t) => t.id) : [selectedTeamParam];

  await connectDB();
  const initiatives = await Initiative.find({ organizationId: member.organizationId }, "name")
    .sort({ name: 1 })
    .lean();
  const initiativeIds = new Set(initiatives.map((i) => String(i._id)));
  const selectedInitiativeParam =
    initiativeParam && (initiativeParam === "all" || initiativeIds.has(initiativeParam))
      ? initiativeParam
      : "all";

  if (accessibleTeams.length === 0) {
    return (
              <div className="space-y-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">
              Org Dashboard
            </h1>
          </div>
          <div className="rounded-xl border border-border bg-panel p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
              <Layers className="h-7 w-7" />
            </div>
            <h2 className="font-heading text-lg font-bold text-ink">No Team access yet</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate">
              You&apos;re not a Member of any Team yet, so there&apos;s nothing to aggregate. Ask an
              Org Admin or Team Admin to add you to a Team.
            </p>
          </div>
        </div>
    );
  }

  const initiativeIdParam = selectedInitiativeParam === "all" ? null : selectedInitiativeParam;

  const [data, cycleTime] = await Promise.all([
    computeDashboard({
      organizationId: member.organizationId,
      teamIds,
      initiativeId: initiativeIdParam,
    }),
    computeCycleTime({ teamIds, initiativeId: initiativeIdParam }),
  ]);

  const exportParams = new URLSearchParams();
  exportParams.set("team", selectedTeamParam);
  exportParams.set("initiative", selectedInitiativeParam);

  return (
          <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">
              Org Dashboard
            </h1>
            <p className="mt-1 text-xs text-slate">
              Open vs. closed, priority mix, and overdue counts — normalized across every
              Team&apos;s own statuses (ORG-7), so the numbers are actually comparable.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DashboardFilters
              teams={accessibleTeams}
              initiatives={initiatives.map((i) => ({ id: String(i._id), name: i.name as string }))}
              currentTeam={selectedTeamParam}
              currentInitiative={selectedInitiativeParam}
              showAllOption={accessibleTeams.length > 1}
            />
            {data.total > 0 && (
              <a
                href={`/api/dashboard/export?${exportParams.toString()}`}
                className="flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink shadow-2xs transition-colors hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
            )}
          </div>
        </div>

        {data.total === 0 ? (
          <div className="rounded-xl border border-border bg-panel p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-slate mb-4">
              <Layers className="h-7 w-7" />
            </div>
            <h2 className="font-heading text-lg font-bold text-ink">Nothing in this scope yet</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate">
              No Work Items match the current Team/Initiative filter. Try widening the scope above.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatTile icon={Clock} label="Open" value={data.open} tone="in-progress" />
              <StatTile icon={CheckCircle2} label="Closed" value={data.closed} tone="done" />
              <StatTile icon={AlertTriangle} label="Overdue" value={data.overdue} tone="blocked" />
              <StatTile icon={Layers} label="Total" value={data.total} tone="neutral" />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
                <div className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Items by priority
                </div>
                <PriorityBreakdown byPriority={data.byPriority} />
              </div>

              <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
                <div className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  By Team
                </div>
                <TeamBreakdownTable perTeam={data.perTeam} />
              </div>

              <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
                <div className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  By Assignee
                </div>
                <AssigneeBreakdownTable byAssignee={data.byAssignee} />
              </div>

              <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
                <div className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Cycle &amp; lead time
                </div>
                <CycleTimeTable stats={cycleTime} />
              </div>
            </div>
          </>
        )}
      </div>
  );
}
