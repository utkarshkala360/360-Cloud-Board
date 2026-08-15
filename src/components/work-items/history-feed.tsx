import { MessageSquare, History as HistoryIcon } from "lucide-react";
import { splitMentionSegments } from "@/lib/mentions";
import { PRIORITY_LABEL, type Priority } from "@/lib/status-categories";
import type { WorkflowStatus as StatusOption } from "@/lib/workflow";

export type HistoryEntry = {
  id: string;
  kind: "field_change" | "comment";
  field?: string;
  oldValue?: unknown;
  newValue?: unknown;
  commentText?: string;
  mentions?: string[];
  memberId: string;
  createdAt: string;
};

type FieldDefLite = { key: string; label: string; fieldType?: string };

function formatValue(
  field: string | undefined,
  value: unknown,
  ctx: { statuses: StatusOption[]; memberNames: Record<string, string>; fields: FieldDefLite[] }
): string {
  if (value === null || value === undefined || value === "") return "(none)";

  if (field === "status") {
    return ctx.statuses.find((s) => s.key === value)?.label ?? String(value);
  }
  if (field === "priority") {
    return PRIORITY_LABEL[value as Priority] ?? String(value);
  }
  if (field === "assignee") {
    return ctx.memberNames[String(value)] ?? "Unassigned";
  }
  if (field === "dueDate") {
    const d = new Date(String(value));
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
  }
  if (field === "labels") {
    return Array.isArray(value) && value.length ? value.join(", ") : "(none)";
  }
  if (field?.startsWith("customFields.")) {
    const key = field.slice("customFields.".length);
    const def = ctx.fields.find((f) => f.key === key);
    if (def?.fieldType === "user_picker") {
      return ctx.memberNames[String(value)] ?? String(value);
    }
    return String(value);
  }
  return String(value);
}

function fieldLabel(field: string | undefined, fields: FieldDefLite[]): string {
  if (!field) return "field";
  if (field.startsWith("customFields.")) {
    const key = field.slice("customFields.".length);
    return fields.find((f) => f.key === key)?.label ?? key;
  }
  const labels: Record<string, string> = {
    title: "Title",
    description: "Description",
    status: "Status",
    priority: "Priority",
    assignee: "Assignee",
    labels: "Labels",
    dueDate: "Due date",
  };
  return labels[field] ?? field;
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function HistoryFeed({
  entries,
  statuses,
  fields,
  memberNames,
  teamMembersForMentions,
}: {
  entries: HistoryEntry[];
  statuses: StatusOption[];
  fields: FieldDefLite[];
  memberNames: Record<string, string>;
  teamMembersForMentions: { id: string; name: string }[];
}) {
  if (entries.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate">
        No activity yet. Changes and comments will show up here.
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {entries.map((entry) => {
        const authorName = memberNames[entry.memberId] ?? "Someone";
        return (
          <li key={entry.id} className="flex gap-2.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-slate">
              {entry.kind === "comment" ? (
                <MessageSquare className="h-3 w-3" />
              ) : (
                <HistoryIcon className="h-3 w-3" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              {entry.kind === "comment" ? (
                <div className="rounded-lg border border-border bg-surface/60 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-medium text-ink">{authorName}</span>
                    <span className="text-slate">· {timeAgo(entry.createdAt)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-ink">
                    {splitMentionSegments(entry.commentText ?? "", teamMembersForMentions).map(
                      (seg, i) =>
                        seg.isMention ? (
                          <span key={i} className="font-medium text-primary">
                            {seg.text}
                          </span>
                        ) : (
                          <span key={i}>{seg.text}</span>
                        )
                    )}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate">
                  <span className="font-medium text-ink">{authorName}</span> changed{" "}
                  <span className="font-medium text-ink">
                    {fieldLabel(entry.field, fields)}
                  </span>{" "}
                  from{" "}
                  <span className="font-medium text-ink">
                    {formatValue(entry.field, entry.oldValue, { statuses, memberNames, fields })}
                  </span>{" "}
                  to{" "}
                  <span className="font-medium text-ink">
                    {formatValue(entry.field, entry.newValue, { statuses, memberNames, fields })}
                  </span>{" "}
                  · {timeAgo(entry.createdAt)}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
