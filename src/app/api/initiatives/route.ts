import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAnyTeamAdmin } from "@/lib/authz";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Initiative } from "@/models/Initiative";

// ORG-5: any authenticated Member can view Initiatives (Core Platform — the
// tag itself, not the Module B macro-stage field, which isn't built this
// phase). Same "View only" floor as Customer (Phase 6).
export async function GET() {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  await connectDB();
  const initiatives = await Initiative.find({ organizationId: member.organizationId })
    .sort({ name: 1 })
    .lean();

  return NextResponse.json({ initiatives });
}

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(160),
  description: z.string().trim().max(2000).optional(),
});

// ORG-5: "creatable by any Team Admin or Org Admin" — requireAnyTeamAdmin
// is the exact same rule Customer creation uses (Phase 6, src/lib/authz.ts).
export async function POST(request: NextRequest) {
  const authz = await requireAnyTeamAdmin();
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }

  await connectDB();
  const initiative = await Initiative.create({
    organizationId: authz.member.organizationId,
    name: parsed.data.name,
    description: parsed.data.description ?? "",
    createdBy: authz.member._id,
  });

  return NextResponse.json({ initiative }, { status: 201 });
}
