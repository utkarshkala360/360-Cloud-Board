"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Pencil, Check, X, Trash2, Building2, Target, CalendarRange } from "lucide-react";
import { useRouter } from "next/navigation";
import { StatusPill } from "@/components/work-items/status-pill";
import { PriorityBadge } from "@/components/work-items/priority-badge";
import { HistoryFeed, type HistoryEntry } from "@/components/work-items/history-feed";
import { CommentForm } from "@/components/work-items/comment-form";
import { CustomFieldInput, type FieldDef } from "@/components/work-items/custom-field-input";
import { WorkItemLinksPanel, type LinkedItem } from "@/components/work-items/work-item-links-panel";
import { AttachmentsPanel, type AttachmentView } from "@/components/work-items/attachments-panel";
import { GuestAccessPanel, type GuestGrantView } from "@/components/access/guest-access-panel";
import { PRIORITIES, PRIORITY_LABEL, type StatusCategory } from "@/lib/status-categories";
import { uploadFilesFromEvent } from "@/lib/attachment-upload";
import type { WorkflowTransition } from "@/lib/workflow";

export type StatusOption = { key: string; label: string; category: StatusCategory };

type WorkItemProps = {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  assignee: string | null;
  reporter: string;
  labels: string[];
  dueDate: string | null;
  customFields: Record<string, unknown>;
  customerId: string | null;
  initiativeId: string | null;
  sprintId: string | null;
  createdAt: string;
  updatedAt: string;
};

const inputClass =
  "h-8 w-full rounded-md border border-border bg-surface px-2.5 text-xs text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

export function WorkItemDetail({
  teamId,
  teamName,
  typeLabel,
  canEdit,
  canComment = canEdit,
  isGuest = false,
  canManageGuests = false,
  currentMemberId,
  workItem: initialWorkItem,
  statuses,
  transitions,
  fields,
  teamMembers,
  customers,
  initiatives,
  sprints = [],
  memberNames,
  initialHistory,
  initialLinks,
  initialAttachments,
  initialGuestGrants = [],
}: {
  teamId: string;
  teamName: string;
  typeLabel: string;
  canEdit: boolean;
  canComment?: boolean;
  isGuest?: boolean;
  canManageGuests?: boolean;
  currentMemberId: string;
  workItem: WorkItemProps;
  statuses: StatusOption[];
  transitions: WorkflowTransition[];
  fields: FieldDef[];
  teamMembers: { id: string; name: string }[];
  customers: { id: string; name: string }[];
  initiatives: { id: string; name: string }[];
  // BD-3: empty for a Team that hasn't opted into Sprints — the Sprint
  // field below renders nothing at all in that case, not a disabled control.
  sprints?: { id: string; name: string; status: string }[];
  memberNames: Record<string, string>;
  initialHistory: HistoryEntry[];
  initialLinks: LinkedItem[];
  initialAttachments: AttachmentView[];
  initialGuestGrants?: GuestGrantView[];
}) {
  const router = useRouter();
  const [item, setItem] = useState(initialWorkItem);
  const [history, setHistory] = useState<HistoryEntry[]>(initialHistory);
  const [names, setNames] = useState(memberNames);
  const [error, setError] = useState<string | null>(null);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(item.title);
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState(item.description);
  const [editingLabels, setEditingLabels] = useState(false);
  const [labelsDraft, setLabelsDraft] = useState(item.labels.join(", "));
  const [customFieldDrafts, setCustomFieldDrafts] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.key, String(item.customFields[f.key] ?? "")]))
  );
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  // A6: paste/drop an image or file directly into the description — uploads
  // it as a real Attachment (logged to history like any other upload) and
  // inserts a Markdown image/link reference at the cursor. Plain text
  // paste is left alone (no files on the clipboard/drop = default behavior).
  async function handleDescriptionFiles(files: FileList | File[]) {
    const { markdown, errors } = await uploadFilesFromEvent(teamId, item.id, files);
    if (errors.length) setError(errors[0]);
    if (!markdown) return;
    const el = descriptionRef.current;
    const start = el?.selectionStart ?? descriptionDraft.length;
    const end = el?.selectionEnd ?? descriptionDraft.length;
    setDescriptionDraft((prev) => `${prev.slice(0, start)}${markdown}\n${prev.slice(end)}`);
  }

  async function refreshHistory() {
    const res = await fetch(`/api/teams/${teamId}/work-items/${item.id}/history`);
    if (!res.ok) return;
    const data = await res.json();
    setHistory(
      data.history.map((h: Record<string, unknown>) => ({
        id: String(h._id),
        kind: h.kind,
        field: h.field,
        oldValue: h.oldValue,
        newValue: h.newValue,
        commentText: h.commentText,
        mentions: (h.mentions as string[]) ?? [],
        attachmentAction: h.attachmentAction,
        attachmentFilename: h.attachmentFilename,
        memberId: String(h.memberId),
        createdAt: h.createdAt,
      }))
    );
  }

  async function patchItem(payload: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/teams/${teamId}/work-items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return false;
    }
    const data = await res.json();
    setItem((prev) => ({
      ...prev,
      ...data.workItem,
      id: String(data.workItem._id),
      assignee: data.workItem.assignee ? String(data.workItem.assignee) : null,
      dueDate: data.workItem.dueDate ? new Date(data.workItem.dueDate).toISOString() : null,
      customerId: data.workItem.customerId ? String(data.workItem.customerId) : null,
      initiativeId: data.workItem.initiativeId ? String(data.workItem.initiativeId) : null,
    }));
    // A newly-picked assignee may not be in the initial memberNames map yet.
    if (payload.assignee) {
      const picked = teamMembers.find((m) => m.id === payload.assignee);
      if (picked) setNames((prev) => ({ ...prev, [picked.id]: picked.name }));
    }
    await refreshHistory();
    return true;
  }

  const allowedNextStatuses = new Set(
    transitions.filter((t) => t.from === item.status).map((t) => t.to)
  );

  async function handleDelete() {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/teams/${teamId}/work-items/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push(`/teams/${teamId}/work-items`);
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? `Could not delete this ${typeLabel}.`);
    }
  }

  const statusMeta = statuses.find((s) => s.key === item.status) ?? {
    key: item.status,
    label: item.status,
    category: "todo" as StatusCategory,
  };

  const isTicket = item.customerId !== null || customers.length > 0;
  const customerName = item.customerId
    ? customers.find((c) => c.id === item.customerId)?.name ?? null
    : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-6">
        <div>
          <div className="flex items-center justify-between gap-2">
            <Link
              href={isGuest ? "/guest-access" : `/teams/${teamId}/work-items`}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
            >
              <ArrowLeft className="h-3 w-3" />
              {isGuest ? "My Guest Access" : `${teamName} ${typeLabel}s`}
            </Link>
            {isGuest && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-slate">
                Viewing as Guest — shared with you only
              </span>
            )}
          </div>

          <div className="mt-2 flex items-start gap-1.5">
            {editingTitle ? (
              <div className="flex flex-1 items-center gap-1.5">
                <input
                  autoFocus
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  className="h-9 flex-1 rounded-md border border-border bg-surface px-2.5 font-heading text-xl font-bold text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  aria-label="Save title"
                  onClick={async () => {
                    if (await patchItem({ title: titleDraft })) setEditingTitle(false);
                  }}
                  className="rounded-md p-1.5 text-status-done hover:bg-status-done-bg"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel"
                  onClick={() => {
                    setTitleDraft(item.title);
                    setEditingTitle(false);
                  }}
                  className="rounded-md p-1.5 text-slate hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">
                  {item.title}
                </h1>
                {canEdit && (
                  <button
                    type="button"
                    aria-label="Edit title"
                    onClick={() => setEditingTitle(true)}
                    className="mt-1 rounded-md p-1 text-slate hover:bg-muted hover:text-ink"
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
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate">
              Description
            </div>
            {canEdit && !editingDescription && (
              <button
                type="button"
                onClick={() => setEditingDescription(true)}
                className="text-xs font-medium text-primary hover:text-primary-hover"
              >
                Edit
              </button>
            )}
          </div>
          {editingDescription ? (
            <div className="space-y-2">
              <textarea
                ref={descriptionRef}
                autoFocus
                value={descriptionDraft}
                onChange={(e) => setDescriptionDraft(e.target.value)}
                onPaste={(e) => {
                  if (e.clipboardData.files.length > 0) {
                    e.preventDefault();
                    handleDescriptionFiles(e.clipboardData.files);
                  }
                }}
                onDrop={(e) => {
                  if (e.dataTransfer.files.length > 0) {
                    e.preventDefault();
                    handleDescriptionFiles(e.dataTransfer.files);
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                rows={8}
                className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (await patchItem({ description: descriptionDraft })) {
                      setEditingDescription(false);
                    }
                  }}
                  className="inline-flex h-7 items-center rounded-md bg-primary px-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDescriptionDraft(item.description);
                    setEditingDescription(false);
                  }}
                  className="inline-flex h-7 items-center rounded-md px-2.5 text-xs font-medium text-slate hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : item.description ? (
            <div className="prose prose-sm max-w-none text-sm text-ink [&_a]:text-primary [&_code]:rounded [&_code]:bg-muted [&_code]:px-1">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{item.description}</ReactMarkdown>
            </div>
          ) : (
            <p className="text-xs text-slate">No description.</p>
          )}
        </div>

        <AttachmentsPanel
          teamId={teamId}
          itemId={item.id}
          canEdit={canEdit}
          initialAttachments={initialAttachments}
          memberNames={names}
          currentMemberId={currentMemberId}
        />

        {!isGuest && (
          <WorkItemLinksPanel
            teamId={teamId}
            itemId={item.id}
            canEdit={canEdit}
            initialLinks={initialLinks}
          />
        )}

        {canManageGuests && (
          <GuestAccessPanel
            endpoint={`/api/teams/${teamId}/work-items/${item.id}/guests`}
            targetLabel={typeLabel}
            initialGrants={initialGuestGrants}
          />
        )}

        <div className="rounded-lg border border-border bg-panel p-5 shadow-xs">
          <div className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-slate">
            Activity
          </div>
          <HistoryFeed
            entries={history}
            statuses={statuses}
            fields={fields}
            memberNames={names}
            teamMembersForMentions={teamMembers}
          />
          {canComment && (
            <div className="mt-4 border-t border-border pt-4">
              <CommentForm
                teamId={teamId}
                itemId={item.id}
                onSubmit={async (text) => {
                  const res = await fetch(
                    `/api/teams/${teamId}/work-items/${item.id}/comments`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ text }),
                    }
                  );
                  if (!res.ok) {
                    const body = await res.json().catch(() => ({}));
                    return { error: body.error ?? "Something went wrong." };
                  }
                  if (!names[currentMemberId]) {
                    setNames((prev) => ({ ...prev, [currentMemberId]: "You" }));
                  }
                  await refreshHistory();
                  return {};
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-panel p-4 shadow-xs">
          <div className="space-y-3">
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                Status
              </div>
              {canEdit ? (
                <select
                  value={item.status}
                  onChange={(e) => patchItem({ status: e.target.value })}
                  className={inputClass}
                >
                  {statuses.map((s) => (
                    <option
                      key={s.key}
                      value={s.key}
                      disabled={s.key !== item.status && !allowedNextStatuses.has(s.key)}
                    >
                      {s.label}
                    </option>
                  ))}
                </select>
              ) : (
                <StatusPill label={statusMeta.label} category={statusMeta.category} />
              )}
            </div>

            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                Priority
              </div>
              {canEdit ? (
                <select
                  value={item.priority}
                  onChange={(e) => patchItem({ priority: e.target.value })}
                  className={inputClass}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABEL[p]}
                    </option>
                  ))}
                </select>
              ) : (
                <PriorityBadge priority={item.priority as (typeof PRIORITIES)[number]} />
              )}
            </div>

            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                Assignee
              </div>
              {canEdit ? (
                <select
                  value={item.assignee ?? ""}
                  onChange={(e) => patchItem({ assignee: e.target.value || null })}
                  className={inputClass}
                >
                  <option value="">Unassigned</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-ink">
                  {item.assignee ? names[item.assignee] ?? "—" : "Unassigned"}
                </p>
              )}
            </div>

            {isTicket && (
              <div>
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Customer
                </div>
                {canEdit ? (
                  <select
                    value={item.customerId ?? ""}
                    onChange={(e) => patchItem({ customerId: e.target.value })}
                    className={inputClass}
                  >
                    {!item.customerId && <option value="">Select a Customer…</option>}
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : customerName ? (
                  <Link
                    href={`/customers/${item.customerId}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
                  >
                    <Building2 className="h-3 w-3" />
                    {customerName}
                  </Link>
                ) : (
                  <p className="text-xs text-slate">—</p>
                )}
              </div>
            )}

            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                Due date
              </div>
              {canEdit ? (
                <input
                  type="date"
                  value={item.dueDate ? item.dueDate.slice(0, 10) : ""}
                  onChange={(e) => patchItem({ dueDate: e.target.value || null })}
                  className={inputClass}
                />
              ) : (
                <p className="text-xs text-ink">
                  {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : "—"}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                Initiative
              </div>
              {canEdit ? (
                <select
                  value={item.initiativeId ?? ""}
                  onChange={(e) => patchItem({ initiativeId: e.target.value || null })}
                  className={inputClass}
                >
                  <option value="">None</option>
                  {initiatives.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              ) : item.initiativeId ? (
                <Link
                  href={`/initiatives/${item.initiativeId}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
                >
                  <Target className="h-3 w-3" />
                  {initiatives.find((i) => i.id === item.initiativeId)?.name ?? "—"}
                </Link>
              ) : (
                <p className="text-xs text-slate">—</p>
              )}
            </div>

            {sprints.length > 0 && (
              <div>
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Sprint
                </div>
                {canEdit ? (
                  <select
                    value={item.sprintId ?? ""}
                    onChange={(e) => patchItem({ sprintId: e.target.value || null })}
                    className={inputClass}
                  >
                    <option value="">Backlog</option>
                    {sprints.map((s) => (
                      <option key={s.id} value={s.id} disabled={s.status === "completed" && s.id !== item.sprintId}>
                        {s.name} ({s.status})
                      </option>
                    ))}
                  </select>
                ) : item.sprintId ? (
                  <Link
                    href={`/teams/${teamId}/sprints/${item.sprintId}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
                  >
                    <CalendarRange className="h-3 w-3" />
                    {sprints.find((s) => s.id === item.sprintId)?.name ?? "—"}
                  </Link>
                ) : (
                  <p className="text-xs text-slate">Backlog</p>
                )}
              </div>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Labels
                </div>
                {canEdit && !editingLabels && (
                  <button
                    type="button"
                    onClick={() => setEditingLabels(true)}
                    className="text-[10px] font-medium text-primary hover:text-primary-hover"
                  >
                    Edit
                  </button>
                )}
              </div>
              {editingLabels ? (
                <div className="space-y-1.5">
                  <input
                    autoFocus
                    value={labelsDraft}
                    onChange={(e) => setLabelsDraft(e.target.value)}
                    placeholder="bug, frontend"
                    className={inputClass}
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const labels = labelsDraft
                          .split(",")
                          .map((l) => l.trim())
                          .filter(Boolean);
                        if (await patchItem({ labels })) setEditingLabels(false);
                      }}
                      className="inline-flex h-6 items-center rounded-md bg-primary px-2 text-[10px] font-semibold text-primary-foreground hover:bg-primary-hover"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLabelsDraft(item.labels.join(", "));
                        setEditingLabels(false);
                      }}
                      className="inline-flex h-6 items-center rounded-md px-2 text-[10px] font-medium text-slate hover:text-ink"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : item.labels.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {item.labels.map((label) => (
                    <span
                      key={label}
                      className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-slate"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate">None</p>
              )}
            </div>

            {fields.length > 0 && (
              <div className="space-y-3 border-t border-border pt-3">
                {fields.map((field) => (
                  <div key={field.id}>
                    <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate">
                      {field.label}
                    </div>
                    {canEdit ? (
                      <CustomFieldInput
                        field={field}
                        value={customFieldDrafts[field.key] ?? ""}
                        onChange={(v) => {
                          setCustomFieldDrafts((prev) => ({ ...prev, [field.key]: v }));
                          if (field.fieldType !== "text" && field.fieldType !== "number") {
                            patchItem({ customFields: { [field.key]: v || null } });
                          }
                        }}
                        teamMembers={teamMembers}
                      />
                    ) : (
                      <p className="text-xs text-ink">
                        {String(item.customFields[field.key] ?? "—")}
                      </p>
                    )}
                    {canEdit && (field.fieldType === "text" || field.fieldType === "number") && (
                      <button
                        type="button"
                        onClick={() =>
                          patchItem({
                            customFields: { [field.key]: customFieldDrafts[field.key] || null },
                          })
                        }
                        className="mt-1 text-[10px] font-medium text-primary hover:text-primary-hover"
                      >
                        Save
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-border pt-3 text-[11px] text-slate">
              Reported by {names[item.reporter] ?? "—"}
              <br />
              Created {new Date(item.createdAt).toLocaleDateString()}
            </div>
          </div>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-status-blocked shadow-2xs transition-colors hover:bg-status-blocked-bg"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete {typeLabel}
          </button>
        )}
      </div>
    </div>
  );
}
