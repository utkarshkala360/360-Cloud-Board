// Plain constants/types only — no Mongoose import (see team-roles.ts for why).
// WT-1: v1 ships exactly two Work Item templates, usable by any Team. A
// Team's `primaryWorkItemType` selects which one it works with; the template
// itself never gains Team-specific behavior — only config (workflow, custom
// fields, Ticket's Customer requirement) varies per Team (ORG-4).
export const WORK_ITEM_TEMPLATES = ["task", "ticket"] as const;
export type WorkItemTemplate = (typeof WORK_ITEM_TEMPLATES)[number];

// Default per-template display label (§4.2) — overridable later by the
// per-Team display-label layer (ORG-8), not yet built.
export const TEMPLATE_LABEL: Record<WorkItemTemplate, string> = {
  task: "Task",
  ticket: "Ticket",
};

export function labelForType(type: string): string {
  return TEMPLATE_LABEL[type as WorkItemTemplate] ?? type.charAt(0).toUpperCase() + type.slice(1);
}

// ORG-8: the per-Team display-label layer. A Team Admin's override
// (Team.displayLabel) wins; otherwise falls back to the template default.
// Presentation only — callers always still write/read WorkItem.type, never
// this string, so renaming a label can never touch the data model (ORG-8).
export function labelForTeam(team: { displayLabel?: string | null; primaryWorkItemType: string }): string {
  return team.displayLabel?.trim() || labelForType(team.primaryWorkItemType);
}
