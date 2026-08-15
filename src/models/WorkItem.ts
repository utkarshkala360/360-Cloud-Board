import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";
import { PRIORITIES } from "@/lib/status-categories";

// The generic Work Item engine (IT-1). `type` is a plain string key (e.g.
// "task", later "ticket") — deliberately not an enum and not a separate
// template registry model, so a new Work Item type is pure config, never a
// new code path (Non-Negotiable #6 / ORG-4).
const WorkItemSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    type: { type: String, required: true, trim: true, lowercase: true },

    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" }, // Markdown

    status: { type: String, required: true },
    priority: { type: String, enum: PRIORITIES, required: true, default: "medium" },

    assignee: { type: Schema.Types.ObjectId, ref: "Member", default: null },
    reporter: { type: Schema.Types.ObjectId, ref: "Member", required: true },

    // Set only for type: "ticket" (WT-1) — enforced at the API layer, not the
    // schema, since a generic engine can't hard-code "ticket requires this"
    // in the shared model (ORG-4). Null for every other type.
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", default: null },

    labels: { type: [String], default: [] },
    dueDate: { type: Date, default: null },

    // ORG-5: optional Org-level Initiative tag, shared across every Team —
    // nullable for every type, set the same way customerId is (a plain
    // reference on the child, no denormalized list on Initiative).
    initiativeId: { type: Schema.Types.ObjectId, ref: "Initiative", default: null },

    // BD-3: which Sprint this item is planned into, if any — null means
    // "on the backlog." Only meaningful for a Team with sprintsEnabled, but
    // not schema-restricted to one (same "generic engine" pattern as every
    // other optional reference on this model — ORG-4).
    sprintId: { type: Schema.Types.ObjectId, ref: "Sprint", default: null },

    // Keyed by CustomFieldDef.key; values are loosely typed per fieldType.
    customFields: { type: Schema.Types.Mixed, default: {} },

    // Fractional rank used for Board column ordering and Backlog
    // drag-to-reorder (BD-2/BD-7). Purely a display concern — not part of
    // the audited field set in work-item-history.ts (see PATCH route).
    order: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

WorkItemSchema.index({ teamId: 1, status: 1 });
WorkItemSchema.index({ teamId: 1, type: 1, order: 1 });
WorkItemSchema.index({ customerId: 1 });
WorkItemSchema.index({ organizationId: 1, initiativeId: 1 });
WorkItemSchema.index({ teamId: 1, sprintId: 1 });

export type WorkItemDoc = InferSchemaType<typeof WorkItemSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const WorkItem = models.WorkItem || model("WorkItem", WorkItemSchema);
