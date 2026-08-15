import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";
import { WORK_ITEM_TEMPLATES } from "@/lib/work-item-templates";

const TeamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    active: { type: Boolean, required: true, default: true },
    // Which of the two v1 templates (WT-1) this Team's Work Items page/board
    // query by default — the mechanism Phase 6 adds so a new Team (Support,
    // Ticket) is pure config, not a new page/component (ORG-4/Non-Negotiable #6).
    primaryWorkItemType: {
      type: String,
      enum: WORK_ITEM_TEMPLATES,
      required: true,
      default: "task",
    },
    // ORG-8: what this Team calls a Work Item in its own UI (e.g. "Ticket"
    // for Support). Presentation only — never touches WorkItem.type or any
    // API field name. null/absent means "use the template default"
    // (TEMPLATE_LABEL[primaryWorkItemType]) — see labelForTeam().
    displayLabel: { type: String, trim: true, default: null },
    // BD-3: Scrum mechanics are opt-in per Team, off by default — a Team
    // that never turns this on never sees Sprint UI anywhere (Sprint
    // Planning page, the Sprint field on a Work Item, the nav link).
    // Team-Admin-editable via PATCH /api/teams/[teamId]/sprint-settings.
    sprintsEnabled: { type: Boolean, required: true, default: false },
    // Org+Team scoped queries (Non-Negotiable #4) — v1 has exactly one
    // Organization, but every Team query is still scoped by it.
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "Member", required: true },
  },
  { timestamps: true }
);

export type TeamDoc = InferSchemaType<typeof TeamSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Team = models.Team || model("Team", TeamSchema);
