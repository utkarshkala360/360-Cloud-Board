import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAnyTeamAdmin } from "@/lib/authz";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Customer, type CustomerDoc } from "@/models/Customer";
import { WorkItem } from "@/models/WorkItem";

const DEFAULT_PAGE_SIZE = 50;

// Any authenticated Member can view Customer records (Roles & Permissions
// Matrix — every non-Guest role gets at least "View only"). Pagination
// redesign — Design 3: real `.skip()/.limit()` instead of the old
// full-collection fetch, called by the Customers page's "Load More" client
// wrapper for every page after the server-rendered first one. No existing
// caller depended on the old unpaginated shape (checked: nothing in the
// codebase called this GET route via fetch before this change — the
// Customers page itself always queried Customer directly, not through this
// route), so this is a clean redesign rather than an additive/back-compat
// branch like the Work Items route needed.
export async function GET(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(sp.get("pageSize")) || DEFAULT_PAGE_SIZE));

  await connectDB();
  const query = { organizationId: member.organizationId };
  const [customers, total] = await Promise.all([
    Customer.find(query)
      .sort({ name: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean<CustomerDoc[]>(),
    Customer.countDocuments(query),
  ]);

  // Linked-Ticket counts, scoped to just this page's Customers — not every
  // Customer in the Org, matching the "only fetch what this page needs"
  // discipline the Work Items aggregation rewrite established.
  const ids = customers.map((c) => c._id);
  const ticketCounts = ids.length
    ? await WorkItem.aggregate([
        { $match: { organizationId: member.organizationId, type: "ticket", customerId: { $in: ids } } },
        { $group: { _id: "$customerId", count: { $sum: 1 } } },
      ])
    : [];
  const countMap = new Map(ticketCounts.map((t: { _id: unknown; count: number }) => [String(t._id), t.count]));

  const rows = customers.map((c) => ({
    id: String(c._id),
    name: c.name,
    primaryContactName: c.contacts?.[0]?.name ?? null,
    ticketCount: countMap.get(String(c._id)) ?? 0,
  }));

  return NextResponse.json({
    customers: rows,
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  });
}

const contactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(60).optional(),
});

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(160),
  contacts: z.array(contactSchema).max(20).optional(),
});

// Org Admin, or Team Admin on any Team (requireAnyTeamAdmin — see authz.ts).
export async function POST(request: NextRequest) {
  const authz = await requireAnyTeamAdmin();
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  await connectDB();
  const customer = await Customer.create({
    organizationId: authz.member.organizationId,
    name: parsed.data.name,
    contacts: parsed.data.contacts ?? [],
    createdBy: authz.member._id,
  });

  return NextResponse.json({ customer }, { status: 201 });
}
