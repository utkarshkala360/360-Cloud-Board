"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PRIORITIES, PRIORITY_LABEL, type StatusCategory } from "@/lib/status-categories";
import { CustomFieldInput, type FieldDef } from "@/components/work-items/custom-field-input";

const inputClass =
  "h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink placeholder:text-slate focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

export function CreateWorkItemForm({
  teamId,
  teamName,
  type,
  typeLabel,
  statuses,
  fields,
  teamMembers,
  customers,
  initiatives,
}: {
  teamId: string;
  teamName: string;
  type: string;
  typeLabel: string;
  statuses: { key: string; label: string; category: StatusCategory }[];
  fields: FieldDef[];
  teamMembers: { id: string; name: string }[];
  customers: { id: string; name: string }[];
  initiatives: { id: string; name: string }[];
}) {
  const router = useRouter();
  const isTicket = type === "ticket";
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState(statuses[0]?.key ?? "");
  const [priority, setPriority] = useState("medium");
  const [assignee, setAssignee] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [initiativeId, setInitiativeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [labelsText, setLabelsText] = useState("");
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isTicket && !customerId) {
      setError("A Ticket requires a linked Customer.");
      return;
    }
    setPending(true);
    setError(null);

    const labels = labelsText
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean);

    const res = await fetch(`/api/teams/${teamId}/work-items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        type,
        status,
        priority,
        assignee: assignee || null,
        customerId: isTicket ? customerId : undefined,
        initiativeId: initiativeId || null,
        dueDate: dueDate || null,
        labels,
        customFields: customFieldValues,
      }),
    });

    setPending(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return;
    }

    const { workItem } = await res.json();
    router.push(`/teams/${teamId}/work-items/${workItem._id}`);
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <Link
          href={`/teams/${teamId}/work-items`}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate hover:text-ink"
        >
          <ArrowLeft className="h-3 w-3" />
          {teamName} {typeLabel}s
        </Link>
        <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-ink">
          New {typeLabel}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-border bg-panel p-6 shadow-xs"
      >
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-ink">Title</label>
          <input
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Fix login redirect loop"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-ink">
            Description <span className="text-slate">(Markdown supported)</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            placeholder="What needs to happen?"
            className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-slate focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
              {statuses.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputClass}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink">Assignee</label>
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={inputClass}>
              <option value="">Unassigned</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink">Due date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink">
              Initiative <span className="text-slate">(optional)</span>
            </label>
            <select
              value={initiativeId}
              onChange={(e) => setInitiativeId(e.target.value)}
              className={inputClass}
            >
              <option value="">None</option>
              {initiatives.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </div>
          {isTicket && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-ink">
                Customer <span className="text-status-blocked">*</span>
              </label>
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className={inputClass}
              >
                <option value="">Select a Customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {customers.length === 0 && (
                <p className="text-[11px] text-slate">
                  No Customers yet —{" "}
                  <Link href="/customers" className="font-medium text-primary hover:text-primary-hover">
                    create one first
                  </Link>
                  .
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-ink">
            Labels <span className="text-slate">(comma-separated)</span>
          </label>
          <input
            value={labelsText}
            onChange={(e) => setLabelsText(e.target.value)}
            placeholder="bug, frontend"
            className={inputClass}
          />
        </div>

        {fields.length > 0 && (
          <div className="space-y-4 border-t border-border pt-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate">
              Team fields
            </div>
            <div className="grid grid-cols-2 gap-4">
              {fields.map((field) => (
                <div key={field.id} className="space-y-1.5">
                  <label className="text-xs font-medium text-ink">{field.label}</label>
                  <CustomFieldInput
                    field={field}
                    value={customFieldValues[field.key] ?? ""}
                    onChange={(v) =>
                      setCustomFieldValues((prev) => ({ ...prev, [field.key]: v }))
                    }
                    teamMembers={teamMembers}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-md bg-status-blocked-bg px-3 py-2 text-xs font-medium text-status-blocked">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2 border-t border-border pt-4">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Creating…" : `Create ${typeLabel}`}
          </button>
          <Link
            href={`/teams/${teamId}/work-items`}
            className="inline-flex h-9 items-center rounded-md px-3 text-xs font-medium text-slate hover:text-ink"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
