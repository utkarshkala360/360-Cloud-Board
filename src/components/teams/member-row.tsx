"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { TEAM_ROLES, type TeamRole } from "@/lib/team-roles";

export function MemberRow({
  teamId,
  memberId,
  name,
  email,
  role,
}: {
  teamId: string;
  memberId: string;
  name: string;
  email: string;
  role: TeamRole;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function changeRole(nextRole: TeamRole) {
    setError(null);
    const res = await fetch(`/api/teams/${teamId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role: nextRole }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return;
    }
    startTransition(() => router.refresh());
  }

  async function remove() {
    setError(null);
    const res = await fetch(`/api/teams/${teamId}/members/${memberId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <tr className="border-b border-border last:border-0">
      <td className="py-3 pr-4">
        <div className="font-medium text-ink">{name}</div>
        <div className="text-xs text-slate">{email}</div>
        {error && <p className="mt-1 text-xs font-medium text-status-blocked">{error}</p>}
      </td>
      <td className="py-3 pr-4">
        <select
          value={role}
          disabled={isPending}
          onChange={(e) => changeRole(e.target.value as TeamRole)}
          className="h-8 rounded-md border border-border bg-surface px-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
        >
          {TEAM_ROLES.map((r) => (
            <option key={r} value={r}>
              {r[0].toUpperCase() + r.slice(1)}
            </option>
          ))}
        </select>
      </td>
      <td className="py-3 pr-4">
        <button
          type="button"
          aria-label={`Remove ${name} from Team`}
          disabled={isPending}
          onClick={remove}
          className="inline-flex items-center gap-1 text-xs font-medium text-status-blocked hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </button>
      </td>
    </tr>
  );
}
