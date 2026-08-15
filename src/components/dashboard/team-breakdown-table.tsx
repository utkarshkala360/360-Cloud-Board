import Link from "next/link";
import type { TeamStats } from "@/lib/dashboard";

// DB-1: "shows, per Team" — the row-level breakdown underneath the
// aggregated stat tiles above it, so the combined count is checkable
// against its parts.
export function TeamBreakdownTable({ perTeam }: { perTeam: TeamStats[] }) {
  if (perTeam.length === 0) {
    return <p className="text-xs text-slate">No Teams in this scope.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-slate">
            <th className="pb-2 pr-4 font-semibold">Team</th>
            <th className="pb-2 pr-4 font-semibold">Open</th>
            <th className="pb-2 pr-4 font-semibold">Closed</th>
            <th className="pb-2 pr-4 font-semibold">Overdue</th>
            <th className="pb-2 pr-4 font-semibold">Total</th>
          </tr>
        </thead>
        <tbody>
          {perTeam.map((t) => (
            <tr key={t.teamId} className="border-b border-border last:border-0">
              <td className="py-2.5 pr-4 font-medium text-ink">
                <Link
                  href={`/teams/${t.teamId}/work-items`}
                  className="hover:text-primary"
                >
                  {t.teamName}
                </Link>
              </td>
              <td className="py-2.5 pr-4 text-slate">{t.open}</td>
              <td className="py-2.5 pr-4 text-slate">{t.closed}</td>
              <td className={`py-2.5 pr-4 ${t.overdue > 0 ? "font-semibold text-status-blocked" : "text-slate"}`}>
                {t.overdue}
              </td>
              <td className="py-2.5 pr-4 font-medium text-ink">{t.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
