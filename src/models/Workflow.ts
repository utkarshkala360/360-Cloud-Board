import mongoose, { Schema, type InferSchemaType, models, model } from "mongoose";
import { STATUS_CATEGORIES } from "@/lib/status-categories";

const StatusSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    category: { type: String, enum: STATUS_CATEGORIES, required: true },
  },
  { _id: false }
);

const TransitionSchema = new Schema(
  {
    from: { type: String, required: true },
    to: { type: String, required: true },
  },
  { _id: false }
);

// Per-Team, per-Work-Item-type workflow (WF-1). Absence of a row for a given
// (teamId, type) means "use the default 3-status template" — see
// src/lib/workflow.ts — so a Team is usable before anyone configures it.
const WorkflowSchema = new Schema(
  {
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    type: { type: String, required: true, trim: true, lowercase: true },
    statuses: { type: [StatusSchema], required: true },
    transitions: { type: [TransitionSchema], required: true },
  },
  { timestamps: true }
);

WorkflowSchema.index({ teamId: 1, type: 1 }, { unique: true });

export type WorkflowDoc = InferSchemaType<typeof WorkflowSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Workflow = models.Workflow || model("Workflow", WorkflowSchema);
