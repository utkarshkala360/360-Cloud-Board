import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ForbiddenState } from "@/components/layout/forbidden-state";
import { ModuleToggles } from "@/components/settings/module-toggles";
import { getCurrentMember } from "@/lib/get-current-member";
import { connectDB } from "@/lib/mongodb";
import { Organization } from "@/models/Organization";

export default async function ModulesSettingsPage() {
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }

  if (member.orgRole !== "org_admin") {
    return (
      <AppShell>
        <ForbiddenState message="Turning Modules on or off org-wide is an Org Admin action (MG-1/MG-2). Ask your Org Admin for access." />
      </AppShell>
    );
  }

  await connectDB();
  const org = await Organization.findById(member.organizationId).lean<{
    moduleJourneyEnabled: boolean;
    moduleLifecycleEnabled: boolean;
  }>();

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">Modules</h1>
          <p className="mt-1 text-xs text-slate">
            Optional, additive macro-stage layers on top of the Core Platform. Turning a Module on
            never changes any Team&apos;s own workflow, custom fields, board, or data (MG-2) — it
            only adds a stage field to Customer or Initiative records.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-panel p-5">
          <ModuleToggles
            initialJourneyEnabled={org?.moduleJourneyEnabled ?? false}
            initialLifecycleEnabled={org?.moduleLifecycleEnabled ?? false}
          />
        </div>
      </div>
    </AppShell>
  );
}
