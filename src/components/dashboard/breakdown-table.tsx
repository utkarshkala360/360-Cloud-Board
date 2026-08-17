import type { BreakdownGroup } from "@/lib/dashboard-breakdown";

const MAX_ROWS = 12;

// One generic grouped-count table for the configurable `breakdown` widget —
// replaces what used to be 3 separate, fixed-shape components
// (PriorityBreakdown/TeamBreakdownTable/AssigneeBreakdownTable). Caps
// visible rows at 12 with a real "+N more groups" note (Non-Negotiable #7)
// rather than either silently truncating or rendering an unbounded table —
// `labels` in particular can produce far more groups than the other fixed
// dimensions ever could.
export function BreakdownTable({ groups, matchedTotal }: { groups: BreakdownGroup[]; matchedTotal: number }) {
  if (matchedTotal === 0) {
    return <p className="text-xs text-slate">No Work Items match this widget&apos;s filters.</p>;
  }

  const visible = groups.slice(0, MAX_ROWS);
  const hiddenCount = groups.length - visible.length;
  const max = Math.max(1, ...visible.map((g) => g.total));

  return (
    <div className="space-y-3">
      {visible.map((g) => {
        const widthPct = Math.max(4, Math.round((g.total / max) * 100));
        return (
          <div key={g.key} className="flex items-center gap-3">
            <span className="w-28 shrink-0 truncate text-xs font-medium text-slate" title={g.label}>
              {g.label}
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${widthPct}%` }} />
            </div>
            <span className="w-16 shrink-0 text-right text-[11px] text-slate">
              {g.open} open · {g.closed} done
            </span>
            <span className="w-6 shrink-0 text-right text-xs font-semibold text-ink">{g.total}</span>
          </div>
        );
      })}
      {hiddenCount > 0 && (
        <p className="text-[11px] text-slate">
          +{hiddenCount} more group{hiddenCount === 1 ? "" : "s"} not shown.
        </p>
      )}
    </div>
  );
}
