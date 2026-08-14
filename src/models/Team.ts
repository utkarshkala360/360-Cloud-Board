import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";

const TeamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    active: { type: Boolean, required: true, default: true },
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
