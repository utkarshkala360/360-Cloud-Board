// Fractional-index ordering shared by the Kanban board (within-column order)
// and the Backlog drag-to-reorder view (BD-2/BD-7). Only the moved card's
// `order` is ever written — neighbors are left untouched — so a reorder is
// always a single-field PATCH through the normal Work Item route.

const GAP = 1000;

/** Rank to give a brand-new Work Item so it sorts after everything else. */
export function nextCreateOrder(existingOrders: number[]): number {
  if (existingOrders.length === 0) return GAP;
  return Math.max(...existingOrders) + GAP;
}

/**
 * Rank to give a card dropped between `before` and `after` (either end may
 * be undefined for "dropped at the start/end of the list"). Halves the gap
 * between neighbors; falls back to GAP-sized steps off the nearest neighbor
 * when there's no neighbor on that side.
 */
export function orderBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return GAP;
  if (before === undefined) return (after as number) - GAP;
  if (after === undefined) return before + GAP;
  return (before + after) / 2;
}

export function sortByOrder<T extends { order: number; createdAt?: string | Date }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return aTime - bTime;
  });
}
