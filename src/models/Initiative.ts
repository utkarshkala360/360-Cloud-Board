import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";

// ORG-5: an Org-level tag grouping Work Items across Teams around one
// cross-team effort (e.g. "Q4 Launch"). Creatable by any Team Admin or Org
// Admin (requireAnyTeamAdmin, same rule as Customer — see Phase 6). No
// denormalized `workItemIds` list, same rationale as Customer's linked
// Tickets: WorkItem.initiativeId is the reference, and "an Initiative's
// Work Items" is a live query, not a list kept in sync.
const InitiativeSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "Member", required: true },
  },
  { timestamps: true }
);

InitiativeSchema.index({ organizationId: 1, name: 1 });

export type InitiativeDoc = InferSchemaType<typeof InitiativeSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Initiative = models.Initiative || model("Initiative", InitiativeSchema);
