"use client";

import { useState } from "react";
import { Columns3, ListOrdered } from "lucide-react";
import { KanbanBoard, type BoardColumnDef } from "@/components/work-items/kanban-board";
import { BacklogList } from "@/components/work-items/backlog-list";
import type { BoardItem } from "@/components/work-items/board-card";
import type { WorkflowTransition } from "@/lib/workflow";

// Owns the one shared `items` array for both the Kanban and Backlog tabs, so
// a move made in one tab is immediately reflected if the user switches to
// the other. Every mutation is optimistic-then-persisted through the same
// PATCH `/api/teams/{teamId}/work-items/{itemId}` route Phase 4 built —
// status moves get diffed into ChangeHistory there exactly as they would
// from the detail page; a failed request rolls the local state back.
export function BoardView({
  teamId,
  itemHrefBase,
  columns,
  transitions,
  initialItems,
  canEdit,
  itemLabel = "Task",
}: {
  teamId: string;
  itemHrefBase: string;
  columns: BoardColumnDef[];
  transitions: WorkflowTransition[];
  initialItems: BoardItem[];
  canEdit: boolean;
  // Per-Team template display noun (Task/Ticket, WT-1) used only for empty-
  // state copy — the board layout, drag logic, and column mapping are
  // identical for every template (ORG-4).
  itemLabel?: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [tab, setTab] = useState<"board" | "backlog">("board");
  const [error, setError] = useState<string | null>(null);

  async function persist(itemId: string, patch: Record<string, unknown>, previous: BoardItem[]) {
    setError(null);
    const res = await fetch(`/api/teams/${teamId}/work-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setItems(previous);
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Couldn't save that move — it's been reverted.");
    }
  }

  function applyOptimistic(itemId: string, patch: { status?: string; order: number }) {
    const previous = items;
    const next = items.map((i) =>
      i.id === itemId ? { ...i, ...(patch.status ? { status: patch.status } : {}), order: patch.order } : i
    );
    setItems(next);
    void persist(itemId, patch, previous);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-lg border border-border bg-panel p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab("board")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === "board" ? "bg-primary text-primary-foreground" : "text-slate hover:text-ink"
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            Board
          </button>
          <button
            type="button"
            onClick={() => setTab("backlog")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === "backlog" ? "bg-primary text-primary-foreground" : "text-slate hover:text-ink"
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            Backlog
          </button>
        </div>
        {!canEdit && (
          <span className="text-[11px] text-slate">Viewer access — drag is disabled.</span>
        )}
      </div>

      {error && (
        <p className="rounded-md bg-status-blocked-bg px-3 py-2 text-xs font-medium text-status-blocked">
          {error}
        </p>
      )}

      {tab === "board" ? (
        <KanbanBoard
          items={items}
          columns={columns}
          transitions={transitions}
          itemHrefBase={itemHrefBase}
          canEdit={canEdit}
          onMove={applyOptimistic}
          itemLabel={itemLabel}
        />
      ) : (
        <BacklogList
          items={items}
          columns={columns}
          itemHrefBase={itemHrefBase}
          canEdit={canEdit}
          onReorder={(itemId, order) => applyOptimistic(itemId, { order })}
          itemLabel={itemLabel}
        />
      )}
    </div>
  );
}
