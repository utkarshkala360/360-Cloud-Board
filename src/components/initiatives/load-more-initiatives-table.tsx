"use client";

import { useState } from "react";
import { toast } from "sonner";
import { InitiativeRow } from "@/components/initiatives/initiative-row";
import { LoadMoreButton } from "@/components/shared/load-more-button";

const PAGE_SIZE = 50;

export type InitiativeRowData = {
  id: string;
  name: string;
  description: string;
  itemCount: number;
};

/**
 * Client wrapper for the org-level (cross-team tag) Initiatives table —
 * Design 3's "Load More" pattern, same shape as Customers. Deliberately
 * NOT used for the Team-run "Sprints" branch of the Initiatives page
 * (out of scope per the plan — that branch stays a plain list, naturally
 * low-cardinality per Team).
 */
export function LoadMoreInitiativesTable({
  initialInitiatives,
  initialTotal,
  initialHasMore,
}: {
  initialInitiatives: InitiativeRowData[];
  initialTotal: number;
  initialHasMore: boolean;
}) {
  const [initiatives, setInitiatives] = useState(initialInitiatives);
  const [total, setTotal] = useState(initialTotal);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  async function loadMore() {
    if (loading) return;
    setLoading(true);
    const nextPage = page + 1;
    try {
      const res = await fetch(`/api/initiatives?page=${nextPage}&pageSize=${PAGE_SIZE}`);
      if (!res.ok) throw new Error("Load more failed");
      const data = await res.json();
      setInitiatives((prev) => [...prev, ...data.initiatives]);
      setPage(nextPage);
      setHasMore(data.hasMore);
      setTotal(data.total);
    } catch {
      toast.error("Couldn't load more Initiatives — try again.");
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
            <th className="pb-2 pr-4 font-semibold">Description</th>
            <th className="pb-2 pr-4 font-semibold">Linked Work Items</th>
            <th className="pb-2 pr-4 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {initiatives.map((initiative) => (
            <InitiativeRow
              key={initiative.id}
              initiativeId={initiative.id}
              name={initiative.name}
              description={initiative.description}
              itemCount={initiative.itemCount}
            />
          ))}
        </tbody>
      </table>
      <LoadMoreButton
        hasMore={hasMore}
        loading={loading}
        loadedCount={initiatives.length}
        total={total}
        onClick={loadMore}
        itemLabel="Initiative"
      />
    </div>
  );
}
