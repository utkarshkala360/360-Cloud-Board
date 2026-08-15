import { TrendingUp } from "lucide-react";
import type { VelocityPoint } from "@/lib/sprint-reports";

// RP-2: last N completed Sprints. A single series (items completed per
// Sprint), so no legend box is needed — the section title names it — and
// every bar is direct-labeled since N is small (a handful of Sprints), not
// a dense series where labeling every point would be noise. Follows the
// same plain-div bar pattern already established by PriorityBreakdown
// (src/components/dashboard/priority-breakdown.tsx) rather than
// introducing a second bar-chart idiom for one more chart.
export function VelocityChart({ points }: { points: VelocityPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="py-8 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-slate">
          <TrendingUp className="h-5 w-5" />
        </div>
        <p className="text-xs text-slate">Velocity appears here once a Sprint completes.</p>
      </div>
    );
  }

  const max = Math.max(1, ...points.map((p) => p.count));

  return (
    <div className="flex h-40 items-end gap-3">
      {points.map((p) => {
        const heightPct = Math.max(4, Math.round((p.count / max) * 100));
        return (
          <div key={p.sprintId} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="text-[11px] font-semibold text-ink">{p.count}</span>
            <div
              className="w-full rounded-t-md bg-primary"
              style={{ height: `${p.count > 0 ? heightPct : 0}%` }}
              title={`${p.sprintName} — completed ${new Date(p.completedAt).toLocaleDateString()} — ${p.count} done`}
            />
            <span className="w-full truncate text-center text-[10px] text-slate" title={p.sprintName}>
              {p.sprintName}
            </span>
          </div>
        );
      })}
    </div>
  );
}
