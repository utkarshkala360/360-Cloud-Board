import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";

export const CHANGE_HISTORY_KINDS = ["field_change", "comment"] as const;
export type ChangeHistoryKind = (typeof CHANGE_HISTORY_KINDS)[number];

// Append-only field-level audit trail (CT-1/CT-2/CT-4) and the comment feed
// (§7.1 IT-3) share this one collection/model — one audit engine, not two.
// Non-Negotiable #5: no route anywhere may update or delete a document here,
// for any role. Only a create path exists (see src/lib/work-item-history.ts).
const ChangeHistorySchema = new Schema(
  {
    workItemId: { type: Schema.Types.ObjectId, ref: "WorkItem", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    memberId: { type: Schema.Types.ObjectId, ref: "Member", required: true },
    kind: { type: String, enum: CHANGE_HISTORY_KINDS, required: true },

    // kind === "field_change"
    field: { type: String },
    oldValue: { type: Schema.Types.Mixed },
    newValue: { type: Schema.Types.Mixed },

    // kind === "comment"
    commentText: { type: String },
    mentions: { type: [Schema.Types.ObjectId], ref: "Member", default: undefined },

    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

ChangeHistorySchema.index({ workItemId: 1, createdAt: 1 });

export type ChangeHistoryDoc = InferSchemaType<typeof ChangeHistorySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ChangeHistory =
  models.ChangeHistory || model("ChangeHistory", ChangeHistorySchema);
