import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgAdmin } from "@/lib/authz";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Organization } from "@/models/Organization";

// MG-1/MG-2: Modules are additive, off by default, Org Admin only. Any
// authenticated Member may read the current flags (Customer/Initiative
// detail pages need to know whether to show the stage field at all); only
// an Org Admin may flip them.
export async function GET() {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  await connectDB();
  const org = await Organization.findById(member.organizationId).lean<{
    moduleJourneyEnabled: boolean;
    moduleLifecycleEnabled: boolean;
  }>();
  return NextResponse.json({
    moduleJourneyEnabled: org?.moduleJourneyEnabled ?? false,
    moduleLifecycleEnabled: org?.moduleLifecycleEnabled ?? false,
  });
}

const patchSchema = z.object({
  moduleJourneyEnabled: z.boolean().optional(),
  moduleLifecycleEnabled: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const authz = await requireOrgAdmin();
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (
    !parsed.success ||
    (parsed.data.moduleJourneyEnabled === undefined && parsed.data.moduleLifecycleEnabled === undefined)
  ) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  await connectDB();
  const org = await Organization.findById(authz.member.organizationId);
  if (!org) {
    return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  }

  if (parsed.data.moduleJourneyEnabled !== undefined) {
    org.moduleJourneyEnabled = parsed.data.moduleJourneyEnabled;
  }
  if (parsed.data.moduleLifecycleEnabled !== undefined) {
    org.moduleLifecycleEnabled = parsed.data.moduleLifecycleEnabled;
  }
  await org.save();

  return NextResponse.json({
    moduleJourneyEnabled: org.moduleJourneyEnabled,
    moduleLifecycleEnabled: org.moduleLifecycleEnabled,
  });
}
