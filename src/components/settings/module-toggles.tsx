"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// MG-1/MG-2: Modules are additive and off by default — this toggle is the
// entire mechanism, same idiom as SprintSettingsToggle (Phase 9) but at the
// Organization level instead of per-Team. Turning a Module on only adds the
// macro stage field to Customer/Initiative; it never touches any Team's own
// workflow, fields, board, or data.
function ModuleToggle({
  label,
  description,
  fieldName,
  enabled,
  onToggled,
}: {
  label: string;
  description: string;
  fieldName: "moduleJourneyEnabled" | "moduleLifecycleEnabled";
  enabled: boolean;
  onToggled: (next: boolean) => void;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setError(null);
    setIsSubmitting(true);
    const next = !enabled;
    const res = await fetch("/api/organization/modules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [fieldName]: next }),
    });
    setIsSubmitting(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong.");
      return;
    }
    onToggled(next);
    router.refresh();
  }

  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div>
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="mt-0.5 text-xs text-slate">{description}</p>
        {error && <p className="mt-1 text-xs font-medium text-status-blocked">{error}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={label}
        disabled={isSubmitting}
        onClick={toggle}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          enabled ? "bg-primary" : "bg-muted"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-panel shadow-xs transition-transform ${
            enabled ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function ModuleToggles({
  initialJourneyEnabled,
  initialLifecycleEnabled,
}: {
  initialJourneyEnabled: boolean;
  initialLifecycleEnabled: boolean;
}) {
  const [journeyEnabled, setJourneyEnabled] = useState(initialJourneyEnabled);
  const [lifecycleEnabled, setLifecycleEnabled] = useState(initialLifecycleEnabled);

  return (
    <div className="divide-y divide-border">
      <ModuleToggle
        label="Module A — Customer Journey"
        description="Adds a macro Journey Stage field (Lead → Onboarding → Active → Renewal/Expansion → Offboarding) to every Customer record."
        fieldName="moduleJourneyEnabled"
        enabled={journeyEnabled}
        onToggled={setJourneyEnabled}
      />
      <ModuleToggle
        label="Module B — Product Lifecycle"
        description="Adds a macro Lifecycle Stage field (Idea → Planned → In Development → QA → Released → Maintenance) to every Initiative."
        fieldName="moduleLifecycleEnabled"
        enabled={lifecycleEnabled}
        onToggled={setLifecycleEnabled}
      />
    </div>
  );
}
