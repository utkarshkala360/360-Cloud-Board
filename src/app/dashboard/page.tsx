import { redirect } from "next/navigation";
import { ShieldCheck, Building2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentMember } from "@/lib/get-current-member";
import { signOutAction } from "@/app/actions/auth";

export default async function DashboardPage() {
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">
            Welcome, {member.name}
          </h1>
          <p className="mt-1 text-xs text-slate">
            Phase 2 placeholder — this route exists to prove real auth protects it.
            Real dashboard content lands in a later phase.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-panel p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Your role
            </div>
            <p className="mt-1 font-heading text-lg font-semibold text-ink">
              {member.orgRole === "org_admin" ? "Org Admin" : "Member"}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-panel p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate">
              <Building2 className="h-4 w-4 text-primary" />
              Signed in as
            </div>
            <p className="mt-1 font-heading text-lg font-semibold text-ink">
              {member.email}
            </p>
          </div>
        </div>

        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink shadow-2xs transition-colors hover:bg-muted"
          >
            Sign out
          </button>
        </form>
      </div>
    </AppShell>
  );
}
