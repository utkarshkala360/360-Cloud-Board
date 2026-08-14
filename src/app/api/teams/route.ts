import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgAdmin } from "@/lib/authz";
import { getCurrentMember } from "@/lib/get-current-member";
import { uniqueSlugFor } from "@/lib/teams";
import { connectDB } from "@/lib/mongodb";
import { Team } from "@/models/Team";

export async function GET() {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  await connectDB();
  const teams = await Team.find({ organizationId: member.organizationId })
    .sort({ name: 1 })
    .lean();

  return NextResponse.json({ teams });
}

const createTeamSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(60),
});

export async function POST(request: NextRequest) {
  const authz = await requireOrgAdmin();
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = createTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid team name." },
      { status: 400 }
    );
  }

  const slug = await uniqueSlugFor(parsed.data.name);
  if (!slug) {
    return NextResponse.json({ error: "Invalid team name." }, { status: 400 });
  }

  await connectDB();
  const team = await Team.create({
    name: parsed.data.name,
    slug,
    active: true,
    organizationId: authz.member.organizationId,
    createdBy: authz.member._id,
  });

  return NextResponse.json({ team }, { status: 201 });
}
