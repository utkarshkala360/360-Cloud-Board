import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import { requireOrgAdmin } from "@/lib/authz";
import { recordCustomerStageChange } from "@/lib/work-item-history";
import { connectDB } from "@/lib/mongodb";
import { Customer } from "@/models/Customer";
import { Organization } from "@/models/Organization";
import { JOURNEY_STAGE_KEYS } from "@/lib/module-stages";

const patchSchema = z.object({
  journeyStage: z.enum(JOURNEY_STAGE_KEYS as [string, ...string[]]).nullable(),
});

// CJ-1: "editable only by Org Admin" — a stricter floor than the rest of
// Customer's fields (name/contacts are requireAnyTeamAdmin, Phase 6), so
// this gets its own route rather than folding into the existing PATCH
// /api/customers/[customerId].
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ customerId: string }> }
) {
  const authz = await requireOrgAdmin();
  if (!authz.ok) {
    return NextResponse.json({ error: authz.message }, { status: authz.status });
  }

  const { customerId } = await params;
  if (!mongoose.isValidObjectId(customerId)) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid stage." },
      { status: 400 }
    );
  }

  await connectDB();
  const org = await Organization.findById(authz.member.organizationId).lean<{
    moduleJourneyEnabled: boolean;
  }>();
  if (!org?.moduleJourneyEnabled) {
    return NextResponse.json(
      { error: "Module A (Customer Journey) is not enabled for this Organization." },
      { status: 400 }
    );
  }

  const customer = await Customer.findOne({
    _id: customerId,
    organizationId: authz.member.organizationId,
  });
  if (!customer) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const oldValue = customer.journeyStage ?? null;
  const newValue = parsed.data.journeyStage;
  if (oldValue !== newValue) {
    customer.journeyStage = newValue;
    await customer.save();
    await recordCustomerStageChange({
      customerId: customer._id,
      memberId: authz.member._id,
      oldValue,
      newValue,
    });
  }

  return NextResponse.json({ customer });
}
