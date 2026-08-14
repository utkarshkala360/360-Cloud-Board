import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";

/**
 * v1 provisions exactly one Organization (ORG-1). The unique `key` gives the
 * bootstrap flow an atomic find-or-create target instead of a race-prone
 * count check.
 */
const OrganizationSchema = new Schema({
  key: { type: String, required: true, unique: true, default: "singleton" },
  name: { type: String, required: true, trim: true },
  createdAt: { type: Date, required: true, default: Date.now },
});

export type OrganizationDoc = InferSchemaType<typeof OrganizationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Organization =
  models.Organization || model("Organization", OrganizationSchema);
