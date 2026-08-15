import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { InitiativeDetail, type LinkedWorkItem, type StageHistoryEntry } from "@/components/initiatives/initiative-detail";
import { getCurrentMember } from "@/lib/get-current-member";
import { resolveTeamRole } from "@/lib/authz";
import { connectDB } from "@/lib/mongodb";
import { Initiative, type InitiativeDoc } from "@/models/Initiative";
import { TeamMembership } from "@/models/TeamMembership";
import { WorkItem, type WorkItemDoc } from "@/models/WorkItem";
import { Team, type TeamDoc } from "@/models/Team";
import { GuestGrant, type GuestGrantDoc } from "@/models/GuestGrant";
import { Organization } from "@/models/Organization";
import { ChangeHistory, type ChangeHistoryDoc } from "@/models/ChangeHistory";
import { Member } from "@/models/Member";
import { getEffectiveWorkflow } from "@/lib/workflow";
import { resolveStatusMeta } from "@/components/work-items/status-pill";
import { labelForTeam } from "@/lib/work-item-templates";

export default async function InitiativeDetailPage({
  params,
}: {
  params: Promise<{ initiativeId: string }>;
}) {
  const { initiativeId } = await params;
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }

  if (!mongoose.isValidObjectId(initiativeId)) {
    return (
      
        <ForbiddenState title="Initiative not found" message="This Initiative doesn't exist or was removed." />
    );
  }

  await connectDB();
  const [initiative, hasTeamAdmin, org] = await Promise.all([
    Initiative.findOne({ _id: initiativeId, organizationId: member.organizationId }).lean<InitiativeDoc>(),
    member.orgRole === "org_admin"
      ? Promise.resolve(true)
      : TeamMembership.exists({ memberId: member._id, role: "admin" }),
    Organization.findById(member.organizationId).lean<{ moduleLifecycleEnabled: boolean }>(),
  ]);

  if (!initiative) {
    return (
      
        <ForbiddenState title="Initiative not found" message="This Initiative doesn't exist or was removed." />
    );
  }

  const canManage = member.orgRole === "org_admin" || !!hasTeamAdmin;

  const allItems = await WorkItem.find({ initiativeId }).sort({ updatedAt: -1 }).lean<WorkItemDoc[]>();

  const teamIds = [...new Set(allItems.map((i) => String(i.teamId)))];
  const teams = teamIds.length
    ? await Team.find({ _id: { $in: teamIds } }, "name displayLabel primaryWorkItemType").lean<TeamDoc[]>()
    : [];
  const teamById = new Map(teams.map((t) => [String(t._id), t]));

  // MB-4: an Initiative is Org-level, but its linked Work Items still live
  // inside their own Team — visible here only if the requester has a real
  // Team role on that item's Team, OR holds a Guest grant reaching it
  // (directly, or via a grant on this whole Initiative). Same boundary the
  // cross-team link panel enforces (src/lib/work-item-links.ts).
  const [roleEntries, hasInitiativeGrant, directGrantIds] = await Promise.all([
    Promise.all(teamIds.map(async (id) => [id, await resolveTeamRole(member, id)] as const)),
    GuestGrant.exists({ memberId: member._id, initiativeId }),
    GuestGrant.find(
      { memberId: member._id, workItemId: { $in: allItems.map((i) => i._id) } },
      "workItemId"
    ).lean<{ workItemId: mongoose.Types.ObjectId }[]>(),
  ]);
  const roleByTeamId = new Map(roleEntries);
  const directGrantIdSet = new Set(directGrantIds.map((g) => String(g.workItemId)));

  const items = allItems.filter((item) => {
    if (roleByTeamId.get(String(item.teamId))) return true;
    if (hasInitiativeGrant) return true;
    return directGrantIdSet.has(String(item._id));
  });
  const hiddenCount = allItems.length - items.length;

  const combos = new Map<string, { teamId: string; type: string }>();
  for (const item of items) combos.set(`${item.teamId}|${item.type}`, { teamId: String(item.teamId), type: item.type });
  const workflowByCombo = new Map(
    await Promise.all(
      [...combos.entries()].map(
        async ([key, c]) => [key, await getEffectiveWorkflow(c.teamId, c.type)] as const
      )
    )
  );

  const linkedItems: LinkedWorkItem[] = items.map((item) => {
    const workflow = workflowByCombo.get(`${item.teamId}|${item.type}`)!;
    const statusMeta = resolveStatusMeta(workflow.statuses, item.status);
    const team = teamById.get(String(item.teamId));
    return {
      id: String(item._id),
      title: item.title,
      teamId: String(item.teamId),
      teamName: team?.name ?? "Unknown Team",
      typeLabel: team ? labelForTeam(team) : "Work Item",
      statusLabel: statusMeta.label,
      statusCategory: statusMeta.category,
      priority: item.priority as LinkedWorkItem["priority"],
    };
  });

  const guestGrants = canManage
    ? await GuestGrant.find({ initiativeId })
        .populate("memberId", "name email")
        .sort({ createdAt: 1 })
        .lean<(GuestGrantDoc & { memberId: { _id: unknown; name: string; email: string } | null })[]>()
    : [];

  const lifecycleModuleEnabled = org?.moduleLifecycleEnabled ?? false;
  let stageHistory: StageHistoryEntry[] = [];
  if (lifecycleModuleEnabled) {
    const rows = await ChangeHistory.find({ initiativeId, field: "lifecycleStage" })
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
    
      <InitiativeDetail
        initiativeId={String(initiative._id)}
        initialName={initiative.name}
        initialDescription={initiative.description}
        canManage={canManage}
        linkedItems={linkedItems}
        hiddenCount={hiddenCount}
        initialGuestGrants={guestGrants
          .filter((g) => g.memberId)
          .map((g) => ({ id: String(g._id), memberName: g.memberId!.name, memberEmail: g.memberId!.email }))}
        lifecycleModuleEnabled={lifecycleModuleEnabled}
        isOrgAdmin={member.orgRole === "org_admin"}
        initialLifecycleStage={initiative.lifecycleStage ?? null}
        stageHistory={stageHistory}
      />
  );
}
