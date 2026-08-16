"use client";

import { useState } from "react";
import Link from "next/link";
import { ListTree, Plus, X } from "lucide-react";
import { StatusPill, resolveStatusMeta } from "@/components/work-items/status-pill";
import { Select, SelectOption } from "@/components/ui/select";
import type { StatusCategory } from "@/lib/status-categories";
import { toast } from "sonner";

export type SubtaskItem = {
  id: string;
  key: string;
  title: string;
  status: string;
};

type StatusOption = { key: string; label: string; category: StatusCategory };
type EligibleItem = { id: string; key: string; title: string };

const inputClass =
  "h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

// Sub-tasks are just ordinary Work Items with a parentId (capped one level
// deep — see validateSubtaskParent). "New" creates one directly; "Link
// existing" fetches the Team's own item list and offers whichever ones
// aren't already someone's parent or child (server re-validates regardless).
export function SubtasksPanel({
  teamId,
  itemId,
  itemType,
  itemCustomerId,
  typeLabel,
  statuses,
  canEdit,
  initialSubtasks,
  isEpic = false,
}: {
  teamId: string;
  itemId: string;
  itemType: string;
  // A Ticket requires a linked Customer (WT-1) — a sub-task of a Ticket
  // inherits the parent's Customer automatically rather than asking again.
  itemCustomerId?: string | null;
  typeLabel: string;
  statuses: StatusOption[];
  canEdit: boolean;
  initialSubtasks: SubtaskItem[];
  // IT-8: an Epic is a plain Work Item with isEpic=true — its "sub-tasks"
  // here ARE its Epic children, no second parent/child mechanism. Only
  // changes the header from a count badge to a real progress bar.
  isEpic?: boolean;
}) {
  const [subtasks, setSubtasks] = useState(initialSubtasks);
  const [mode, setMode] = useState<"none" | "new" | "link">("none");
  const [newTitle, setNewTitle] = useState("");
  const [eligible, setEligible] = useState<EligibleItem[] | null>(null);
  const [linkTargetId, setLinkTargetId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doneCount = subtasks.filter(
    (s) => resolveStatusMeta(statuses, s.status).category === "done"
  ).length;

  function reset() {
    setMode("none");
    setNewTitle("");
    setLinkTargetId("");
    setError(null);
  }

  async function createSubtask() {
    if (!newTitle.trim()) return;
    setPending(true);
    setError(null);
    const res = await fetch(`/api/teams/${teamId}/work-items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        type: itemType,
        parentId: itemId,
        customerId: itemCustomerId ?? undefined,
      }),
    });
    setPending(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return;
    }
    const { workItem } = await res.json();
    setSubtasks((prev) => [
      ...prev,
      { id: String(workItem._id), key: workItem.key, title: workItem.title, status: workItem.status },
    ]);
    reset();
  }

  async function openLink() {
    setMode("link");
    if (eligible) return;
    const res = await fetch(`/api/teams/${teamId}/work-items?type=${itemType}`);
    if (!res.ok) return;
    const data = await res.json();
    setEligible(
      (data.workItems ?? [])
        .filter((w: { _id: string; parentId: string | null }) => w._id !== itemId && !w.parentId)
        .map((w: { _id: string; key: string; title: string }) => ({
          id: w._id,
          key: w.key,
          title: w.title,
        }))
    );
  }

  async function linkExisting() {
    if (!linkTargetId) return;
    setPending(true);
    setError(null);
    const res = await fetch(`/api/teams/${teamId}/work-items/${linkTargetId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentId: itemId }),
    });
    setPending(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return;
    }
    const { workItem } = await res.json();
    setSubtasks((prev) => [
      ...prev,
      { id: String(workItem._id), key: workItem.key, title: workItem.title, status: workItem.status },
    ]);
    reset();
  }

  async function unlink(subtaskId: string) {
    const res = await fetch(`/api/teams/${teamId}/work-items/${subtaskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentId: null }),
    });
    if (!res.ok) {
      toast.error("Could not remove that sub-task.");
      return;
    }
    setSubtasks((prev) => prev.filter((s) => s.id !== subtaskId));
    toast.success("Sub-task removed — the item itself wasn't deleted.");
  }

  return (
    <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate">
            {isEpic ? "Epic progress" : "Sub-tasks"}
          </div>
          {subtasks.length > 0 && !isEpic && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-slate">
              {doneCount}/{subtasks.length} done
            </span>
          )}
        </div>
        {canEdit && mode === "none" && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMode("new")}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
            <button
              type="button"
              onClick={openLink}
              className="text-xs font-medium text-primary hover:text-primary-hover"
            >
              Link existing
            </button>
          </div>
        )}
      </div>

      {isEpic && subtasks.length > 0 && (
        <div className="mb-3 flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.round((doneCount / subtasks.length) * 100)}%` }}
            />
          </div>
          <span className="shrink-0 text-[11px] font-medium text-slate">
            {doneCount}/{subtasks.length} done
          </span>
        </div>
      )}

      {subtasks.length === 0 && mode === "none" ? (
        <div className="py-4 text-center">
          <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-slate">
            <ListTree className="h-4 w-4" />
          </div>
          <p className="text-xs text-slate">No sub-{typeLabel.toLowerCase()}s yet.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {subtasks.map((s) => {
            const meta = resolveStatusMeta(statuses, s.status);
            return (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <span className="mr-1.5 font-mono text-[10px] text-slate">{s.key}</span>
                  <Link
                    href={`/teams/${teamId}/work-items/${s.id}`}
                    className="text-sm font-medium text-ink hover:text-primary"
                  >
                    {s.title}
                  </Link>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <StatusPill label={meta.label} category={meta.category} />
                  {canEdit && (
                    <button
                      type="button"
                      aria-label="Remove sub-task"
                      title="Removes the sub-task relationship — doesn't delete the item"
                      onClick={() => unlink(s.id)}
                      className="rounded-md p-1 text-slate hover:bg-status-blocked-bg hover:text-status-blocked"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {mode === "new" && (
        <div className="mt-3 space-y-2 border-t border-border pt-3">
          <input
            autoFocus
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={`New sub-${typeLabel.toLowerCase()} title…`}
            className={`${inputClass} w-full`}
          />
          {error && <p className="text-xs font-medium text-status-blocked">{error}</p>}
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={!newTitle.trim() || pending}
              onClick={createSubtask}
              className="inline-flex h-7 items-center rounded-md bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "Creating…" : "Create"}
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium text-slate hover:text-ink"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {mode === "link" && (
        <div className="mt-3 space-y-2 border-t border-border pt-3">
          <Select
            value={linkTargetId}
            onValueChange={setLinkTargetId}
            placeholder={eligible === null ? "Loading…" : "Select a Work Item…"}
            className={`${inputClass} w-full`}
            disabled={eligible === null}
          >
            {(eligible ?? []).map((w) => (
              <SelectOption key={w.id} value={w.id}>
                {w.key} — {w.title}
              </SelectOption>
            ))}
          </Select>
          {eligible !== null && eligible.length === 0 && (
            <p className="text-xs text-slate">
              No eligible Work Items — everything on this Team is already a parent or a sub-task.
            </p>
          )}
          {error && <p className="text-xs font-medium text-status-blocked">{error}</p>}
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={!linkTargetId || pending}
              onClick={linkExisting}
              className="inline-flex h-7 items-center rounded-md bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "Linking…" : "Link"}
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium text-slate hover:text-ink"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
