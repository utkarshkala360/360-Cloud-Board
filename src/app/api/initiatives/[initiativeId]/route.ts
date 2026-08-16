import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import { requireAnyTeamAdmin } from "@/lib/authz";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Initiative } from "@/models/Initiative";
import { validateOriginInput } from "@/lib/origin-links";
import { ORIGIN_KINDS } from "@/lib/origin-types";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ initiativeId: string }> }
) {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { initiativeId } = await params;
  if (!mongoose.isValidObjectId(initiativeId)) {
    return NextResponse.json({ error: "Initiative not found." }, { status: 404 });
  }

  await connectDB();
  const initiative = await Initiative.findOne({
    _id: initiativeId,
    organizationId: member.organizationId,
  }).lean();
  if (!initiative) {
    return NextResponse.json({ error: "Initiative not found." }, { status: 404 });
  }

  return NextResponse.json({ initiative });
}

const patchSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  // XM-1: "originated from" — same coupled-pair rule as WorkItem's PATCH.
  originatedFromKind: z.enum(ORIGIN_KINDS).nullable().optional(),
  originatedFromId: z.string().nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ initiativeId: string }> }
) {
  const authz = await requireAnyTeamAdmin();
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const { initiativeId } = await params;
  if (!mongoose.isValidObjectId(initiativeId)) {
    return NextResponse.json({ error: "Initiative not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (
    !parsed.success ||
    (parsed.data.name === undefined &&
      parsed.data.description === undefined &&
      parsed.data.originatedFromKind === undefined &&
      parsed.data.originatedFromId === undefined)
  ) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  await connectDB();
  const initiative = await Initiative.findOne({
    _id: initiativeId,
    organizationId: authz.member.organizationId,
  });
  if (!initiative) {
    return NextResponse.json({ error: "Initiative not found." }, { status: 404 });
  }

  if (parsed.data.name !== undefined) initiative.name = parsed.data.name;
  if (parsed.data.description !== undefined) initiative.description = parsed.data.description;

  if (parsed.data.originatedFromKind !== undefined || parsed.data.originatedFromId !== undefined) {
    const kind = parsed.data.originatedFromKind ?? null;
    const id = parsed.data.originatedFromId ?? null;
    if ((kind === null) !== (id === null)) {
      return NextResponse.json(
        { error: "Origin type and reference must be set or cleared together." },
        { status: 400 }
      );
    }
    const validated = await validateOriginInput(kind, id, authz.member);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    initiative.originatedFromKind = validated.kind;
    initiative.originatedFromId = validated.id;
  }

  await initiative.save();

  return NextResponse.json({ initiative });
}
