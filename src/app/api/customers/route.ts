import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAnyTeamAdmin } from "@/lib/authz";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Customer } from "@/models/Customer";

// Any authenticated Member can view Customer records (Roles & Permissions
// Matrix — every non-Guest role gets at least "View only").
export async function GET() {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  await connectDB();
  const customers = await Customer.find({ organizationId: member.organizationId })
    .sort({ name: 1 })
    .lean();

  return NextResponse.json({ customers });
}

const contactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(60).optional(),
});

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(160),
  contacts: z.array(contactSchema).max(20).optional(),
});

// Org Admin, or Team Admin on any Team (requireAnyTeamAdmin — see authz.ts).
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
  const customer = await Customer.create({
    organizationId: authz.member.organizationId,
    name: parsed.data.name,
    contacts: parsed.data.contacts ?? [],
    createdBy: authz.member._id,
  });

  return NextResponse.json({ customer }, { status: 201 });
}
