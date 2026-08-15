import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { CreateWorkItemForm } from "@/components/work-items/create-work-item-form";
import { requireTeamRole } from "@/lib/authz";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { getFieldDefs } from "@/lib/custom-fields";
import { getTeamMentionCandidates } from "@/lib/work-items";
import { connectDB } from "@/lib/mongodb";
import { Team, type TeamDoc } from "@/models/Team";
import { Customer } from "@/models/Customer";
import { Initiative } from "@/models/Initiative";
import { labelForTeam } from "@/lib/work-item-templates";

export default async function NewWorkItemPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const authz = await requireTeamRole(teamId, "member");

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
              : "Creating Work Items requires at least Team Member access."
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

  const workItemType = team.primaryWorkItemType;
  const isTicket = workItemType === "ticket";

  const [workflow, fieldDefs, teamMembers, customers, initiatives] = await Promise.all([
    getEffectiveWorkflow(teamId, workItemType),
    getFieldDefs(teamId, workItemType),
    getTeamMentionCandidates(teamId),
    isTicket ? Customer.find({ organizationId: authz.member.organizationId }, "name").sort({ name: 1 }).lean() : Promise.resolve([]),
    Initiative.find({ organizationId: authz.member.organizationId }, "name").sort({ name: 1 }).lean(),
  ]);

  const fields = fieldDefs.map((f) => ({
    id: String(f._id),
    key: f.key,
    label: f.label,
    fieldType: f.fieldType,
    options: f.options ?? undefined,
  }));

  return (
    <AppShell>
      <CreateWorkItemForm
        teamId={teamId}
        teamName={team.name}
        type={workItemType}
        typeLabel={labelForTeam(team)}
        statuses={workflow.statuses}
        fields={fields}
        teamMembers={teamMembers}
        customers={customers.map((c) => ({ id: String(c._id), name: c.name as string }))}
        initiatives={initiatives.map((i) => ({ id: String(i._id), name: i.name as string }))}
      />
    </AppShell>
  );
}
