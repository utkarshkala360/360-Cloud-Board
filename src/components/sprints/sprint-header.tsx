"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, CheckCircle2, Pencil, Check, X } from "lucide-react";
import { SPRINT_STATUS_LABEL, type SprintStatus } from "@/lib/sprint-status";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { fullDateTimeTitle } from "@/lib/format-date";
import { toast } from "sonner";

const STATUS_BADGE: Record<SprintStatus, string> = {
  planned: "bg-muted text-slate",
  active: "bg-status-in-progress-bg text-status-in-progress",
  completed: "bg-status-done-bg text-status-done",
};

function fmt(d: string) {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function SprintHeader({
  teamId,
  sprintId,
  name: initialName,
  goal: initialGoal,
  startDate,
  endDate,
  status,
  canManage,
}: {
  teamId: string;
  sprintId: string;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  status: SprintStatus;
  canManage: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [goal, setGoal] = useState(initialGoal);
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(initialName);
  const [goalDraft, setGoalDraft] = useState(initialGoal);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false);

  async function saveEdit() {
    setError(null);
    const res = await fetch(`/api/teams/${teamId}/sprints/${sprintId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nameDraft, goal: goalDraft }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return;
    }
    setName(nameDraft);
    setGoal(goalDraft);
    setEditing(false);
  }

  async function runAction(action: "start" | "complete") {
    setError(null);
    setIsBusy(true);
    const res = await fetch(`/api/teams/${teamId}/sprints/${sprintId}/${action}`, { method: "POST" });
    setIsBusy(false);
    setConfirmCompleteOpen(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const message = body.error ?? "Something went wrong.";
      setError(message);
      toast.error(message);
      return;
    }
    toast.success(action === "start" ? "Sprint started." : "Sprint completed.");
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {error && (
        <p className="rounded-md bg-status-blocked-bg px-3 py-2 text-xs font-medium text-status-blocked">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="space-y-1.5">
              <input
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="h-9 w-full max-w-md rounded-md border border-border bg-surface px-2.5 font-heading text-lg font-bold text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <input
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                placeholder="Sprint goal (optional)"
                className="h-8 w-full max-w-md rounded-md border border-border bg-surface px-2.5 text-xs text-ink placeholder:text-slate focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={saveEdit}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  <Check className="h-3 w-3" /> Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(name);
                    setGoalDraft(goal);
                    setEditing(false);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium text-slate hover:text-ink"
                >
                  <X className="h-3 w-3" /> Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-1.5">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-heading text-xl font-bold tracking-tight text-ink">{name}</h1>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[status]}`}>
                    {SPRINT_STATUS_LABEL[status]}
                  </span>
                </div>
                {goal && <p className="mt-1 text-xs text-slate">{goal}</p>}
                <p className="mt-1 text-[11px] text-slate">
                  <span title={fullDateTimeTitle(startDate)}>{fmt(startDate)}</span>
                  {" – "}
                  <span title={fullDateTimeTitle(endDate)}>{fmt(endDate)}</span>
                </p>
              </div>
              {canManage && status === "planned" && (
                <button
                  type="button"
                  aria-label="Edit Sprint"
                  onClick={() => setEditing(true)}
                  className="mt-1 rounded-md p-1 text-slate hover:bg-muted hover:text-ink"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {canManage && !editing && (
          <div className="flex shrink-0 gap-2">
            {status === "planned" && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => runAction("start")}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" /> Start Sprint
              </button>
            )}
            {status === "active" && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmCompleteOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-panel px-3 text-xs font-semibold text-ink shadow-2xs hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete Sprint
              </button>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmCompleteOpen}
        onOpenChange={setConfirmCompleteOpen}
        title="Complete this Sprint?"
        description="Incomplete items will roll over to the next Sprint or the backlog."
        confirmLabel="Complete"
        pending={isBusy}
        onConfirm={() => runAction("complete")}
      />
    </div>
  );
}
