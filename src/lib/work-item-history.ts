import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { ChangeHistory } from "@/models/ChangeHistory";
import { extractMentionedMemberIds, type MentionableMember } from "@/lib/mentions";

export type FieldDiff = { field: string; oldValue: unknown; newValue: unknown };

function normalize(value: unknown): unknown {
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof mongoose.Types.ObjectId) return value.toString();
  if (Array.isArray(value)) return value.map(normalize);
  return value;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
}

/** Diffs a fixed set of top-level fields between the before/after state of a Work Item. */
export function diffWorkItemFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[]
): FieldDiff[] {
  const diffs: FieldDiff[] = [];
  for (const field of fields) {
    if (!valuesEqual(before[field], after[field])) {
      diffs.push({ field, oldValue: normalize(before[field]) ?? null, newValue: normalize(after[field]) ?? null });
    }
  }
  return diffs;
}

/** Diffs customFields key-by-key so each field gets its own history record (CT-1). */
export function diffCustomFields(
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined
): FieldDiff[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const diffs: FieldDiff[] = [];
  for (const key of keys) {
    const oldValue = before?.[key];
    const newValue = after?.[key];
    if (!valuesEqual(oldValue, newValue)) {
      diffs.push({ field: `customFields.${key}`, oldValue: normalize(oldValue) ?? null, newValue: normalize(newValue) ?? null });
    }
  }
  return diffs;
}

type Id = mongoose.Types.ObjectId | string;

/** The only way a ChangeHistory document is ever created — there is no update/delete path (Non-Negotiable #5). */
export async function recordFieldChanges(params: {
  workItemId: Id;
  teamId: Id;
  memberId: Id;
  diffs: FieldDiff[];
}) {
  if (params.diffs.length === 0) return [];
  await connectDB();
  return ChangeHistory.insertMany(
    params.diffs.map((d) => ({
      workItemId: params.workItemId,
      teamId: params.teamId,
      memberId: params.memberId,
      kind: "field_change" as const,
      field: d.field,
      oldValue: d.oldValue,
      newValue: d.newValue,
      createdAt: new Date(),
    }))
  );
}

export async function recordComment(params: {
  workItemId: Id;
  teamId: Id;
  memberId: Id;
  commentText: string;
  teamMembers: MentionableMember[];
}) {
  await connectDB();
  const mentions = extractMentionedMemberIds(params.commentText, params.teamMembers);
  return ChangeHistory.create({
    workItemId: params.workItemId,
    teamId: params.teamId,
    memberId: params.memberId,
    kind: "comment",
    commentText: params.commentText,
    mentions: mentions.length ? mentions : undefined,
    createdAt: new Date(),
  });
}
