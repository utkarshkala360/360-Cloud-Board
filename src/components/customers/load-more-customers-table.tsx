"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CustomerRow } from "@/components/customers/customer-row";
import { LoadMoreButton } from "@/components/shared/load-more-button";

const PAGE_SIZE = 50;

export type CustomerRowData = {
  id: string;
  name: string;
  primaryContactName: string | null;
  ticketCount: number;
};

/**
 * Client wrapper around the Customers table — Design 3's "Load More"
 * pattern, simplest of the four surfaces (no grouping/semantic sort to
 * preserve, unlike Work Items). Seeded from the server-rendered first page
 * (page.tsx), fetches subsequent pages from `GET /api/customers`.
 */
export function LoadMoreCustomersTable({
  initialCustomers,
  initialTotal,
  initialHasMore,
}: {
  initialCustomers: CustomerRowData[];
  initialTotal: number;
  initialHasMore: boolean;
}) {
  const [customers, setCustomers] = useState(initialCustomers);
  const [total, setTotal] = useState(initialTotal);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  async function loadMore() {
    if (loading) return;
    setLoading(true);
    const nextPage = page + 1;
    try {
      const res = await fetch(`/api/customers?page=${nextPage}&pageSize=${PAGE_SIZE}`);
      if (!res.ok) throw new Error("Load more failed");
      const data = await res.json();
      setCustomers((prev) => [...prev, ...data.customers]);
      setPage(nextPage);
      setHasMore(data.hasMore);
      setTotal(data.total);
    } catch {
      toast.error("Couldn't load more Customers — try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-slate">
            <th className="pb-2 pr-4 font-semibold">Name</th>
            <th className="pb-2 pr-4 font-semibold">Primary Contact</th>
            <th className="pb-2 pr-4 font-semibold">Linked Tickets</th>
            <th className="pb-2 pr-4 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <CustomerRow
              key={customer.id}
              customerId={customer.id}
              name={customer.name}
              primaryContactName={customer.primaryContactName}
              ticketCount={customer.ticketCount}
            />
          ))}
        </tbody>
      </table>
      <LoadMoreButton
        hasMore={hasMore}
        loading={loading}
        loadedCount={customers.length}
        total={total}
        onClick={loadMore}
        itemLabel="Customer"
      />
    </div>
  );
}
