import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Users, ClipboardList, Settings2 } from "lucide-react";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { AddMemberForm } from "@/components/teams/add-member-form";
import { MemberRow } from "@/components/teams/member-row";
import { requireTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { Team, type TeamDoc } from "@/models/Team";
import { TeamMembership, type TeamRole } from "@/models/TeamMembership";
import { labelForTeam, getWorkItemTemplateDefs } from "@/lib/work-item-templates";
import { getStageTrack } from "@/lib/stage-tracks";
import { MacroStagePicker } from "@/components/shared/macro-stage-picker";

type PopulatedMembership = {
  _id: unknown;
  role: TeamRole;
  memberId: { _id: unknown; name: string; email: string } | null;
};

export default async function TeamMembersPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "admin");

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
              : "Managing membership requires Team Admin on this Team (or Org Admin)."
          }
        />
    );
  }

  await connectDB();
  const [team, memberships] = await Promise.all([
    Team.findById(teamId).lean<TeamDoc>(),
    TeamMembership.find({ teamId })
      .populate("memberId", "name email")
      .sort({ createdAt: 1 })
      .lean<PopulatedMembership[]>(),
  ]);

  if (!team) {
    return (
              <ForbiddenState title="Team not found" message="This Team doesn't exist or was removed." />
    );
  }

  const [templates, teamStageTrack] = await Promise.all([
    getWorkItemTemplateDefs(authz.member.organizationId),
    getStageTrack(authz.member.organizationId, "team"),
  ]);
  const typeLabel = labelForTeam(team, templates);

  return (
          <div className="space-y-6">
        <div>
          <Link
            href="/settings/teams"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
          >
            <ArrowLeft className="h-3 w-3" />
            All Teams
          </Link>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">
              {team.name}
            </h1>
            <div className="flex items-center gap-2">
              <Link
                href={`/teams/${teamId}/work-items`}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink shadow-2xs hover:bg-muted"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                {typeLabel}s
              </Link>
              <Link
                href={`/settings/teams/${teamId}/work-item-config`}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink shadow-2xs hover:bg-muted"
              >
                <Settings2 className="h-3.5 w-3.5" />
                {typeLabel} Config
              </Link>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate">
            Manage who belongs to this Team and their role. Org Admin has Admin
            access here by default, even without an explicit membership row (MB-2).
          </p>
        </div>

        {teamStageTrack?.enabled && (
          <MacroStagePicker
            endpoint={`/api/teams/${teamId}/macro-stage`}
            stages={teamStageTrack.stages}
            isOrgAdmin={authz.member.orgRole === "org_admin"}
            initialValue={team.macroStage ?? null}
            label={teamStageTrack.name}
          />
        )}

        <div className="rounded-lg border border-border bg-panel p-5">
          <AddMemberForm teamId={String(team._id)} />
        </div>

        <div className="rounded-lg border border-border bg-panel p-5">
          {memberships.length === 0 ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-slate mb-3">
                <Users className="h-5 w-5" />
              </div>
              <p className="text-xs text-slate">
                No explicit members yet. Add one by email above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-slate">
                    <th className="pb-2 pr-4 font-semibold">Member</th>
                    <th className="pb-2 pr-4 font-semibold">Role</th>
                    <th className="pb-2 pr-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {memberships
                    .filter((m) => m.memberId)
                    .map((m) => (
                      <MemberRow
                        key={String(m._id)}
                        teamId={String(team._id)}
                        memberId={String(m.memberId!._id)}
                        name={m.memberId!.name}
                        email={m.memberId!.email}
                        role={m.role}
                        canEditProfile={authz.member.orgRole === "org_admin"}
                      />
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
  );
}
