import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { WorkItem } from "@/models/WorkItem";
import { Team } from "@/models/Team";
import { TeamMembership } from "@/models/TeamMembership";
import { Member } from "@/models/Member";
import type { MentionableMember } from "@/lib/mentions";

export async function loadTeamWorkItem(teamId: string, itemId: string) {
  if (!mongoose.isValidObjectId(itemId)) return null;
  await connectDB();
  return WorkItem.findOne({ _id: itemId, teamId });
}

type PopulatedMembership = { memberId: { _id: unknown; name: string } | null };

/**
 * Everyone with real access to this Team: explicit TeamMembership rows plus
 * every org-wide Org Admin (who has Admin here by inheritance, MB-2, even
 * without a membership row — see effectiveTeamRole in authz.ts). Used for
 * both the assignee picker and @mention name matching, so an Org Admin
 * acting on a Team they never got explicitly added to is still assignable
 * and mentionable.
 */
export async function getTeamMentionCandidates(teamId: string): Promise<MentionableMember[]> {
  await connectDB();
  const team = await Team.findById(teamId).lean<{ organizationId: unknown }>();

  const [memberships, orgAdmins] = await Promise.all([
    TeamMembership.find({ teamId }).populate("memberId", "name").lean<PopulatedMembership[]>(),
    team
      ? Member.find({ organizationId: team.organizationId, orgRole: "org_admin" }, "name").lean()
      : Promise.resolve([]),
  ]);

  const byId = new Map<string, string>();
  for (const admin of orgAdmins) {
    byId.set(String(admin._id), admin.name);
  }
  for (const m of memberships) {
    if (m.memberId) byId.set(String(m.memberId._id), m.memberId.name);
  }

  return [...byId.entries()].map(([id, name]) => ({ id, name }));
}
