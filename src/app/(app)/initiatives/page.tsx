import { redirect } from "next/navigation";
import { Target } from "lucide-react";
import { CreateInitiativeForm } from "@/components/initiatives/create-initiative-form";
import { InitiativeRow } from "@/components/initiatives/initiative-row";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Initiative, type InitiativeDoc } from "@/models/Initiative";
import { TeamMembership } from "@/models/TeamMembership";
import { WorkItem } from "@/models/WorkItem";

// ORG-5: an Initiative is Org-level, not owned by one Team — every
// non-Guest role can view (Roles & Permissions Matrix); creating one is
// gated at the API layer via requireAnyTeamAdmin (Team Admin or Org Admin).
export default async function InitiativesPage() {
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }

  await connectDB();
  const [initiatives, hasTeamAdmin, itemCounts] = await Promise.all([
    Initiative.find({ organizationId: member.organizationId })
      .sort({ name: 1 })
      .lean<InitiativeDoc[]>(),
    member.orgRole === "org_admin"
      ? Promise.resolve(true)
      : TeamMembership.exists({ memberId: member._id, role: "admin" }),
    WorkItem.aggregate([
      { $match: { organizationId: member.organizationId, initiativeId: { $ne: null } } },
      { $group: { _id: "$initiativeId", count: { $sum: 1 } } },
    ]),
  ]);

  const canManage = member.orgRole === "org_admin" || !!hasTeamAdmin;
  const itemCountByInitiative = new Map(
    itemCounts.map((t: { _id: unknown; count: number }) => [String(t._id), t.count])
  );

  return (
    
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">Initiatives</h1>
          <p className="mt-1 text-xs text-slate">
            A shared, Org-level tag grouping Work Items across every Team around one cross-team
            effort (ORG-5) — e.g. tagging a Dev Task and a Marketing Task both under &quot;Q4
            Launch&quot; without a full roadmap tool.
          </p>
        </div>

        {canManage && (
          <div className="rounded-lg border border-border bg-panel p-5">
            <CreateInitiativeForm />
          </div>
        )}

        <div className="rounded-lg border border-border bg-panel p-5">
          {initiatives.length === 0 ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-slate mb-3">
                <Target className="h-5 w-5" />
              </div>
              <p className="text-xs text-slate">
                {canManage
                  ? "No Initiatives yet. Create the first one above."
                  : "No Initiatives yet."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-slate">
                    <th className="pb-2 pr-4 font-semibold">Name</th>
                    <th className="pb-2 pr-4 font-semibold">Description</th>
                    <th className="pb-2 pr-4 font-semibold">Linked Work Items</th>
                    <th className="pb-2 pr-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {initiatives.map((initiative) => (
                    <InitiativeRow
                      key={String(initiative._id)}
                      initiativeId={String(initiative._id)}
                      name={initiative.name}
                      description={initiative.description}
                      itemCount={itemCountByInitiative.get(String(initiative._id)) ?? 0}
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
