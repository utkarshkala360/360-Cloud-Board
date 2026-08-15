import { PRIORITIES, PRIORITY_LABEL, type Priority } from "@/lib/status-categories";

// Reuses the exact PRIORITY_CLASSES hues already validated for the
// StatusPill/PriorityBadge components (Phase 1 semantic tokens) rather than
// introducing a new categorical palette — one bar per priority, always
// direct-labeled with its count, so identity never rides on color alone.
const BAR_FILL: Record<Priority, string> = {
  low: "bg-status-todo",
  medium: "bg-status-in-progress",
  high: "bg-status-blocked",
  urgent: "bg-status-blocked",
};

export function PriorityBreakdown({ byPriority }: { byPriority: Record<Priority, number> }) {
  const max = Math.max(1, ...PRIORITIES.map((p) => byPriority[p]));

  return (
    <div className="space-y-3">
      {PRIORITIES.map((p) => {
        const count = byPriority[p];
        const widthPct = Math.round((count / max) * 100);
        return (
          <div key={p} className="flex items-center gap-3">
            <span className="w-16 shrink-0 text-xs font-medium text-slate">
              {PRIORITY_LABEL[p]}
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${BAR_FILL[p]}`}
                style={{ width: `${count > 0 ? Math.max(widthPct, 4) : 0}%` }}
              />
            </div>
            <span className="w-6 shrink-0 text-right text-xs font-semibold text-ink">{count}</span>
          </div>
        );
      })}
    </div>
  );
}
