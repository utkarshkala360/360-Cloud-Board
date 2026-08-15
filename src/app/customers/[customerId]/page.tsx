import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { AppShell } from "@/components/layout/app-shell";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { CustomerDetail, type LinkedTicket, type StageHistoryEntry } from "@/components/customers/customer-detail";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Customer, type CustomerDoc } from "@/models/Customer";
import { TeamMembership } from "@/models/TeamMembership";
import { WorkItem, type WorkItemDoc } from "@/models/WorkItem";
import { Team } from "@/models/Team";
import { Organization } from "@/models/Organization";
import { ChangeHistory, type ChangeHistoryDoc } from "@/models/ChangeHistory";
import { Member } from "@/models/Member";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { resolveStatusMeta } from "@/components/work-items/status-pill";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }

  if (!mongoose.isValidObjectId(customerId)) {
    return (
      <AppShell>
        <ForbiddenState title="Customer not found" message="This Customer doesn't exist or was removed." />
      </AppShell>
    );
  }

  await connectDB();
  const [customer, hasTeamAdmin, org] = await Promise.all([
    Customer.findOne({ _id: customerId, organizationId: member.organizationId }).lean<CustomerDoc>(),
    member.orgRole === "org_admin"
      ? Promise.resolve(true)
      : TeamMembership.exists({ memberId: member._id, role: "admin" }),
    Organization.findById(member.organizationId).lean<{ moduleJourneyEnabled: boolean }>(),
  ]);

  if (!customer) {
    return (
      <AppShell>
        <ForbiddenState title="Customer not found" message="This Customer doesn't exist or was removed." />
      </AppShell>
    );
  }

  const tickets = await WorkItem.find({ customerId })
    .sort({ updatedAt: -1 })
    .lean<WorkItemDoc[]>();

  const teamIds = [...new Set(tickets.map((t) => String(t.teamId)))];
  const teams = teamIds.length
    ? await Team.find({ _id: { $in: teamIds } }, "name").lean()
    : [];
  const teamNameById = new Map(teams.map((t) => [String(t._id), t.name as string]));

  const workflowByTeam = new Map(
    await Promise.all(
      teamIds.map(async (teamId) => [teamId, await getEffectiveWorkflow(teamId, "ticket")] as const)
    )
  );

  const linkedTickets: LinkedTicket[] = tickets.map((t) => {
    const workflow = workflowByTeam.get(String(t.teamId))!;
    const statusMeta = resolveStatusMeta(workflow.statuses, t.status);
    return {
      id: String(t._id),
      title: t.title,
      teamId: String(t.teamId),
      teamName: teamNameById.get(String(t.teamId)) ?? "Unknown Team",
      statusLabel: statusMeta.label,
      statusCategory: statusMeta.category,
      priority: t.priority as LinkedTicket["priority"],
    };
  });

  const journeyModuleEnabled = org?.moduleJourneyEnabled ?? false;
  let stageHistory: StageHistoryEntry[] = [];
  if (journeyModuleEnabled) {
    const rows = await ChangeHistory.find({ customerId, field: "journeyStage" })
      .sort({ createdAt: 1 })
      .lean<ChangeHistoryDoc[]>();
    const memberIds = [...new Set(rows.map((r) => String(r.memberId)))];
    const members = memberIds.length
      ? await Member.find({ _id: { $in: memberIds } }, "name").lean()
      : [];
    const nameById = new Map(members.map((m) => [String(m._id), m.name as string]));
    stageHistory = rows.map((r) => ({
      id: String(r._id),
      oldValue: (r.oldValue as string | null) ?? null,
      newValue: (r.newValue as string | null) ?? null,
      memberName: nameById.get(String(r.memberId)) ?? "Someone",
      createdAt: r.createdAt.toISOString(),
    }));
  }

  return (
    <AppShell>
      <CustomerDetail
        customerId={String(customer._id)}
        initialName={customer.name}
        initialContacts={(customer.contacts ?? []).map((c) => ({
          name: c.name,
          email: c.email || undefined,
          phone: c.phone || undefined,
        }))}
        canManage={member.orgRole === "org_admin" || !!hasTeamAdmin}
        linkedTickets={linkedTickets}
        journeyModuleEnabled={journeyModuleEnabled}
        isOrgAdmin={member.orgRole === "org_admin"}
        initialJourneyStage={customer.journeyStage ?? null}
        stageHistory={stageHistory}
      />
    </AppShell>
  );
}
