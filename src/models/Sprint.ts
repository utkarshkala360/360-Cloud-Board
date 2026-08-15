import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";
import { SPRINT_STATUSES } from "@/lib/sprint-status";

// BD-3/BD-4: a Sprint is a Team-scoped planning container — opt-in per Team
// (Team.sprintsEnabled), never required. `status` is the lifecycle source of
// truth (planned → active → completed); at most one Sprint per Team may be
// "active" at a time, enforced in src/lib/sprints.ts, not the schema, since
// that's a cross-document invariant.
const SprintSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    name: { type: String, required: true, trim: true },
    goal: { type: String, default: "", trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: SPRINT_STATUSES, required: true, default: "planned" },
    createdBy: { type: Schema.Types.ObjectId, ref: "Member", required: true },
  },
  { timestamps: true }
);

SprintSchema.index({ teamId: 1, status: 1 });
SprintSchema.index({ teamId: 1, startDate: 1 });

export type SprintDoc = InferSchemaType<typeof SprintSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Sprint = models.Sprint || model("Sprint", SprintSchema);
