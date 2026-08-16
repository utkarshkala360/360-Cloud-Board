import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";
import { LIFECYCLE_STAGE_KEYS } from "@/lib/module-stages";
import { ORIGIN_KINDS } from "@/lib/origin-types";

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
    // PL-1 (Module B, Phase 10): same null-unless-Module-on-and-set pattern
    // as Customer.journeyStage — PL-5 requires the tag stay flat (ORG-5)
    // with no macro stage when the Module is off.
    lifecycleStage: { type: String, enum: LIFECYCLE_STAGE_KEYS, default: null },
    // XM-1: same "originated from" reference WorkItem gets — marks that
    // this Initiative explicitly originated from a Customer or a Work Item
    // (e.g. a Ticket/piece of feedback that became this Initiative).
    originatedFromKind: { type: String, enum: ORIGIN_KINDS, default: null },
    originatedFromId: { type: Schema.Types.ObjectId, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "Member", required: true },
  },
  { timestamps: true }
);

InitiativeSchema.index({ organizationId: 1, name: 1 });

export type InitiativeDoc = InferSchemaType<typeof InitiativeSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Initiative = models.Initiative || model("Initiative", InitiativeSchema);
