import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { CreateCustomerForm } from "@/components/customers/create-customer-form";
import { LoadMoreCustomersTable } from "@/components/customers/load-more-customers-table";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Customer, type CustomerDoc } from "@/models/Customer";
import { TeamMembership } from "@/models/TeamMembership";
import { WorkItem } from "@/models/WorkItem";

const PAGE_SIZE = 50;

// CU-1: a Customer is Org-level, not owned by one Team — every non-Guest
// role can view (Roles & Permissions Matrix); managing (create/edit) is
// gated at the API layer via requireAnyTeamAdmin (see src/lib/authz.ts).
export default async function CustomersPage() {
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }

  await connectDB();
  const query = { organizationId: member.organizationId };
  const [customers, total, hasTeamAdmin] = await Promise.all([
    // Pagination redesign (Design 3): server-rendered first page only (50),
    // matching the "no waterfall" first-paint precedent every other list
    // page in this codebase already follows — subsequent pages come from
    // GET /api/customers via LoadMoreCustomersTable.
    Customer.find(query).sort({ name: 1 }).limit(PAGE_SIZE).lean<CustomerDoc[]>(),
    Customer.countDocuments(query),
    member.orgRole === "org_admin"
      ? Promise.resolve(true)
      : TeamMembership.exists({ memberId: member._id, role: "admin" }),
  ]);

  const ids = customers.map((c) => c._id);
  const ticketCounts = ids.length
    ? await WorkItem.aggregate([
        { $match: { organizationId: member.organizationId, type: "ticket", customerId: { $in: ids } } },
        { $group: { _id: "$customerId", count: { $sum: 1 } } },
      ])
    : [];

  const canManage = member.orgRole === "org_admin" || !!hasTeamAdmin;
  const ticketCountByCustomer = new Map(
    ticketCounts.map((t: { _id: unknown; count: number }) => [String(t._id), t.count])
  );

  return (
    
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">Customers</h1>
          <p className="mt-1 text-xs text-slate">
            A single, Org-level Customer record shared by every Team that works with them (CU-1) —
            Sales, CS, and Support all reference the same one instead of separate copies.
          </p>
        </div>

        {canManage && (
          <div className="rounded-lg border border-border bg-panel p-5">
            <CreateCustomerForm />
          </div>
        )}

        <div className="rounded-lg border border-border bg-panel p-5">
          {total === 0 ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-slate mb-3">
                <Building2 className="h-5 w-5" />
              </div>
              <p className="text-xs text-slate">
                {canManage
                  ? "No Customers yet. Create the first one above."
                  : "No Customers yet."}
              </p>
            </div>
          ) : (
            <LoadMoreCustomersTable
              initialCustomers={customers.map((customer) => ({
                id: String(customer._id),
                name: customer.name,
                primaryContactName: customer.contacts?.[0]?.name ?? null,
                ticketCount: ticketCountByCustomer.get(String(customer._id)) ?? 0,
              }))}
              initialTotal={total}
              initialHasMore={PAGE_SIZE < total}
            />
          )}
        </div>
      </div>
  );
}
