import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CalendarRange, TrendingUp, Download } from "lucide-react";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { SprintCreateForm } from "@/components/sprints/sprint-create-form";
import { requireTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { Team, type TeamDoc } from "@/models/Team";
import { Sprint, type SprintDoc } from "@/models/Sprint";
import { computeVelocity } from "@/lib/sprint-reports";
import { VelocityChart } from "@/components/sprints/velocity-chart";
import { SPRINT_STATUS_LABEL, type SprintStatus } from "@/lib/sprint-status";
import { labelForTeam } from "@/lib/work-item-templates";
import { fullDateTimeTitle } from "@/lib/format-date";

const STATUS_BADGE: Record<SprintStatus, string> = {
  planned: "bg-muted text-slate",
  active: "bg-status-in-progress-bg text-status-in-progress",
  completed: "bg-status-done-bg text-status-done",
};

export default async function SprintsPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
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
              : "Viewing Sprints requires at least Team Viewer access."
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

  const typeLabel = labelForTeam(team);
  const canManage = authz.role === "member" || authz.role === "admin";

  if (!team.sprintsEnabled) {
    return (
      
        <div className="space-y-6">
          <Link
            href={`/teams/${teamId}/board`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
          >
            <ArrowLeft className="h-3 w-3" /> {team.name} Board
          </Link>
          <div className="rounded-xl border border-border bg-panel p-8 text-center shadow-xs">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-slate">
              <CalendarRange className="h-7 w-7" />
            </div>
            <h2 className="font-heading text-lg font-bold text-ink">Sprints aren&apos;t on for {team.name}</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate">
              Scrum mechanics are opt-in per Team (BD-3). {authz.role === "admin"
                ? <>A Team Admin can turn them on from <Link href={`/settings/teams/${teamId}/work-item-config`} className="font-medium text-primary hover:text-primary-hover">Work Item Configuration</Link>.</>
                : "Ask a Team Admin to turn them on from Work Item Configuration."}
            </p>
          </div>
        </div>
    );
  }

  const [sprints, velocity] = await Promise.all([
    Sprint.find({ teamId }).sort({ startDate: 1 }).lean<SprintDoc[]>(),
    computeVelocity(teamId),
  ]);

  const active = sprints.filter((s) => s.status === "active");
  const planned = sprints.filter((s) => s.status === "planned");
  const completed = [...sprints.filter((s) => s.status === "completed")].reverse();

  function SprintRow({ sprint }: { sprint: SprintDoc }) {
    return (
      <li className="flex items-center justify-between gap-3 py-2.5">
        <div className="min-w-0">
          <Link
            href={`/teams/${teamId}/sprints/${sprint._id}`}
            className="flex items-center gap-1 truncate text-sm font-medium text-ink hover:text-primary"
          >
            {sprint.name}
            <ArrowUpRight className="h-3 w-3 shrink-0" />
          </Link>
          <span className="text-[11px] text-slate">
            <span title={fullDateTimeTitle(sprint.startDate)}>
              {new Date(sprint.startDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>{" "}
            –{" "}
            <span title={fullDateTimeTitle(sprint.endDate)}>
              {new Date(sprint.endDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
            {sprint.goal ? ` · ${sprint.goal}` : ""}
          </span>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[sprint.status as SprintStatus]}`}>
          {SPRINT_STATUS_LABEL[sprint.status as SprintStatus]}
        </span>
      </li>
    );
  }

  return (
    
      <div className="space-y-6">
        <div>
          <Link
            href={`/teams/${teamId}/board`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
          >
            <ArrowLeft className="h-3 w-3" /> {team.name} Board
          </Link>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-ink">
            {team.name} · Sprints
          </h1>
          <p className="mt-1 text-xs text-slate">
            Plan, run, and close Sprints for {typeLabel.toLowerCase()}s (BD-3/BD-4).
          </p>
        </div>

        {canManage && (
          <div className="rounded-lg border border-border bg-panel p-5">
            <h2 className="mb-3 font-heading text-sm font-semibold text-ink">Create a Sprint</h2>
            <SprintCreateForm teamId={teamId} />
          </div>
        )}

        {sprints.length === 0 ? (
          <div className="rounded-xl border border-border bg-panel p-8 text-center shadow-xs">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <CalendarRange className="h-7 w-7" />
            </div>
            <h2 className="font-heading text-lg font-bold text-ink">No Sprints yet</h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate">
              {canManage ? "Create the first Sprint above to start planning." : "No Sprints have been created for this Team yet."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {(active.length > 0 || planned.length > 0) && (
              <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Active &amp; Planned
                </div>
                <ul className="divide-y divide-border">
                  {[...active, ...planned].map((s) => (
                    <SprintRow key={String(s._id)} sprint={s} />
                  ))}
                </ul>
              </div>
            )}
            {completed.length > 0 && (
              <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Completed
                </div>
                <ul className="divide-y divide-border">
                  {completed.map((s) => (
                    <SprintRow key={String(s._id)} sprint={s} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate">
              <TrendingUp className="h-3.5 w-3.5" />
              Velocity — last {velocity.length || "N"} Sprints
            </div>
            {velocity.length > 0 && (
              <a
                href={`/api/teams/${teamId}/sprints/velocity-export`}
                className="flex items-center gap-1 text-[11px] font-medium text-slate hover:text-primary"
                title="Export velocity as CSV"
              >
                <Download className="h-3 w-3" /> CSV
              </a>
            )}
          </div>
          <VelocityChart points={velocity} />
        </div>
      </div>
  );
}
