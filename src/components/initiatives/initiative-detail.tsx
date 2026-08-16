"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Pencil, Check, X, Layers } from "lucide-react";
import { StatusPill } from "@/components/work-items/status-pill";
import { PriorityBadge } from "@/components/work-items/priority-badge";
import { GuestAccessPanel, type GuestGrantView } from "@/components/access/guest-access-panel";
import { OriginPanel, type OriginValue } from "@/components/shared/origin-panel";
import { TimelineFeed } from "@/components/shared/timeline-feed";
import { MemberHoverCard } from "@/components/ui/member-hover-card";
import { Select, SelectOption } from "@/components/ui/select";
import { LIFECYCLE_STAGES, lifecycleStageLabel } from "@/lib/module-stages";
import { fullDateTimeTitle } from "@/lib/format-date";
import type { StatusCategory, Priority } from "@/lib/status-categories";
import type { TimelineEntry } from "@/lib/timeline";

export type StageHistoryEntry = {
  id: string;
  oldValue: string | null;
  newValue: string | null;
  memberName: string;
  createdAt: string;
};

export type LinkedWorkItem = {
  id: string;
  title: string;
  teamId: string;
  teamName: string;
  typeLabel: string;
  statusLabel: string;
  statusCategory: StatusCategory;
  priority: Priority;
};

export function InitiativeDetail({
  initiativeId,
  initialName,
  initialDescription,
  canManage,
  linkedItems,
  hiddenCount = 0,
  initialGuestGrants = [],
  lifecycleModuleEnabled = false,
  isOrgAdmin = false,
  initialLifecycleStage = null,
  stageHistory = [],
  initialOrigin = null,
  customers = [],
  timelineEntries = [],
}: {
  initiativeId: string;
  initialName: string;
  initialDescription: string;
  canManage: boolean;
  linkedItems: LinkedWorkItem[];
  hiddenCount?: number;
  initialGuestGrants?: GuestGrantView[];
  lifecycleModuleEnabled?: boolean;
  isOrgAdmin?: boolean;
  initialLifecycleStage?: string | null;
  stageHistory?: StageHistoryEntry[];
  initialOrigin?: OriginValue | null;
  customers?: { id: string; name: string }[];
  timelineEntries?: TimelineEntry[];
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(initialName);
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState(initialDescription);
  const [lifecycleStage, setLifecycleStage] = useState(initialLifecycleStage);
  const [error, setError] = useState<string | null>(null);

  async function patch(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/initiatives/${initiativeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong.");
      return false;
    }
    router.refresh();
    return true;
  }

  // PL-1: Org-Admin-only, a stricter floor than name/description
  // (Team-Admin-eligible via `canManage`) — a separate endpoint, not reused
  // through `patch()`/`canManage` above.
  async function setStage(next: string) {
    setError(null);
    const res = await fetch(`/api/initiatives/${initiativeId}/lifecycle-stage`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lifecycleStage: next }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong.");
      return;
    }
    setLifecycleStage(next);
    router.refresh();
  }

  // Grouped by Team so a cross-team Initiative reads as "who's working on
  // this," not a flat undifferentiated list (ORG-5's whole point).
  const byTeam = new Map<string, { teamName: string; items: LinkedWorkItem[] }>();
  for (const item of linkedItems) {
    const entry = byTeam.get(item.teamId) ?? { teamName: item.teamName, items: [] };
    entry.items.push(item);
    byTeam.set(item.teamId, entry);
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        <div>
          <Link href="/initiatives" className="text-xs font-medium text-slate hover:text-ink">
            ← All Initiatives
          </Link>
          <div className="mt-2 flex items-center gap-1.5">
            {editingName ? (
              <div className="flex flex-1 items-center gap-1.5">
                <input
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="h-9 flex-1 rounded-md border border-border bg-surface px-2.5 font-heading text-xl font-bold text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  aria-label="Save name"
                  onClick={async () => {
                    if (await patch({ name: nameDraft })) {
                      setName(nameDraft);
                      setEditingName(false);
                    }
                  }}
                  className="rounded-md p-1.5 text-status-done hover:bg-status-done-bg"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel"
                  onClick={() => {
                    setNameDraft(name);
                    setEditingName(false);
                  }}
                  className="rounded-md p-1.5 text-slate hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">{name}</h1>
                {canManage && (
                  <button
                    type="button"
                    aria-label="Edit name"
                    onClick={() => setEditingName(true)}
                    className="rounded-md p-1 text-slate hover:bg-muted hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {error && (
          <p className="rounded-md bg-status-blocked-bg px-3 py-2 text-xs font-medium text-status-blocked">
            {error}
          </p>
        )}

        <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate">
              Linked Work Items
            </div>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-slate">
              {linkedItems.length}
            </span>
          </div>
          {hiddenCount > 0 && (
            <p className="mb-3 text-[11px] text-slate">
              {hiddenCount} more {hiddenCount === 1 ? "item is" : "items are"} tagged here on Teams
              you don&apos;t have access to.
            </p>
          )}
          {linkedItems.length === 0 ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-slate mb-3">
                <Layers className="h-5 w-5" />
              </div>
              <p className="text-xs text-slate">No Work Items tagged with this Initiative yet.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {[...byTeam.entries()].map(([teamId, group]) => (
                <div key={teamId}>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate">
                    {group.teamName}
                  </div>
                  <ul className="divide-y divide-border">
                    {group.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <Link
                            href={`/teams/${item.teamId}/work-items/${item.id}`}
                            className="block truncate text-sm font-medium text-ink hover:text-primary"
                          >
                            {item.title}
                          </Link>
                          <span className="text-[11px] text-slate">{item.typeLabel}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <StatusPill label={item.statusLabel} category={item.statusCategory} />
                          <PriorityBadge priority={item.priority} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
          <div className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-slate">
            Timeline
          </div>
          <TimelineFeed entries={timelineEntries} />
        </div>
      </div>

      <div className="space-y-4">
        {lifecycleModuleEnabled && (
          <div className="rounded-lg border border-border bg-panel p-4 shadow-xs">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate">
              Lifecycle Stage
            </div>
            {isOrgAdmin ? (
              <Select
                value={lifecycleStage ?? ""}
                onValueChange={setStage}
                placeholder="Not set"
                className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {LIFECYCLE_STAGES.map((s) => (
                  <SelectOption key={s.key} value={s.key}>
                    {s.label}
                  </SelectOption>
                ))}
              </Select>
            ) : (
              <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {lifecycleStageLabel(lifecycleStage)}
              </span>
            )}
            {stageHistory.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
                {stageHistory.map((h) => (
                  <li key={h.id} className="text-[11px] text-slate">
                    <MemberHoverCard name={h.memberName}>
                      <span className="font-medium text-ink">{h.memberName}</span>
                    </MemberHoverCard>{" "}
                    moved{" "}
                    {lifecycleStageLabel(h.oldValue)} → {lifecycleStageLabel(h.newValue)} ·{" "}
                    <span title={fullDateTimeTitle(h.createdAt)}>
                      {new Date(h.createdAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="rounded-lg border border-border bg-panel p-4 shadow-xs">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate">
              Description
            </div>
            {canManage && !editingDescription && (
              <button
                type="button"
                onClick={() => setEditingDescription(true)}
                className="text-[10px] font-medium text-primary hover:text-primary-hover"
              >
                Edit
              </button>
            )}
          </div>
          {editingDescription ? (
            <div className="space-y-2">
              <textarea
                autoFocus
                value={descriptionDraft}
                onChange={(e) => setDescriptionDraft(e.target.value)}
                rows={4}
                className="w-full resize-y rounded-md border border-border bg-surface px-2.5 py-2 text-xs text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    if (await patch({ description: descriptionDraft })) {
                      setDescription(descriptionDraft);
                      setEditingDescription(false);
                    }
                  }}
                  className="inline-flex h-7 items-center rounded-md bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDescriptionDraft(description);
                    setEditingDescription(false);
                  }}
                  className="inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium text-slate hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink">
              {description || <span className="text-slate">No description.</span>}
            </p>
          )}
        </div>

        <OriginPanel
          patchEndpoint={`/api/initiatives/${initiativeId}`}
          canEdit={canManage}
          initialOrigin={initialOrigin}
          customers={customers}
        />

        {canManage && (
          <GuestAccessPanel
            endpoint={`/api/initiatives/${initiativeId}/guests`}
            targetLabel="Initiative"
            initialGrants={initialGuestGrants}
          />
        )}
      </div>
    </div>
  );
}
