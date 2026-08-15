// §8/§9: Module A (Customer Journey) and Module B (Product Lifecycle) macro
// stages. Fixed Org-level scales, not per-Team configurable — same precedent
// Non-Negotiable #10 already established for Priority (a single fixed list
// every Team writes to directly, no per-Team customization UI in v1).

export const JOURNEY_STAGES = [
  { key: "lead", label: "Lead" },
  { key: "onboarding", label: "Onboarding" },
  { key: "active", label: "Active" },
  { key: "renewal_expansion", label: "Renewal/Expansion" },
  { key: "offboarding", label: "Offboarding" },
] as const;
export type JourneyStage = (typeof JOURNEY_STAGES)[number]["key"];
export const JOURNEY_STAGE_KEYS = JOURNEY_STAGES.map((s) => s.key);

export const LIFECYCLE_STAGES = [
  { key: "idea", label: "Idea" },
  { key: "planned", label: "Planned" },
  { key: "in_development", label: "In Development" },
  { key: "qa", label: "QA" },
  { key: "released", label: "Released" },
  { key: "maintenance", label: "Maintenance" },
] as const;
export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number]["key"];
export const LIFECYCLE_STAGE_KEYS = LIFECYCLE_STAGES.map((s) => s.key);

export function journeyStageLabel(key: string | null | undefined): string {
  return JOURNEY_STAGES.find((s) => s.key === key)?.label ?? "—";
}

export function lifecycleStageLabel(key: string | null | undefined): string {
  return LIFECYCLE_STAGES.find((s) => s.key === key)?.label ?? "—";
}
