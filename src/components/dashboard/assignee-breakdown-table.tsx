import type { AssigneeStats } from "@/lib/dashboard";

// RP-4: "shows, per assignee" — the same row-level breakdown pattern
// TeamBreakdownTable already established for RP-1's "per Team" requirement,
// applied to the one grouping the dashboard didn't cover yet.
export function AssigneeBreakdownTable({ byAssignee }: { byAssignee: AssigneeStats[] }) {
  if (byAssignee.length === 0) {
    return <p className="text-xs text-slate">No Work Items in this scope.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-slate">
            <th className="pb-2 pr-4 font-semibold">Assignee</th>
            <th className="pb-2 pr-4 font-semibold">Open</th>
            <th className="pb-2 pr-4 font-semibold">Closed</th>
            <th className="pb-2 pr-4 font-semibold">Total</th>
          </tr>
        </thead>
        <tbody>
          {byAssignee.map((a) => (
            <tr key={a.assigneeId ?? "unassigned"} className="border-b border-border last:border-0">
              <td className={`py-2.5 pr-4 font-medium ${a.assigneeId ? "text-ink" : "text-slate italic"}`}>
                {a.assigneeName}
              </td>
              <td className="py-2.5 pr-4 text-slate">{a.open}</td>
              <td className="py-2.5 pr-4 text-slate">{a.closed}</td>
              <td className="py-2.5 pr-4 font-medium text-ink">{a.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
