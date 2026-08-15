import { AppShell } from "@/components/layout/app-shell";

export default function Loading() {
  return (
    <AppShell>
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          <div className="h-7 w-56 animate-pulse rounded bg-muted" />
          <div className="h-3 w-80 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-24 animate-pulse rounded-lg border border-border bg-panel" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-40 animate-pulse rounded-lg border border-border bg-panel" />
          <div className="h-40 animate-pulse rounded-lg border border-border bg-panel" />
        </div>
        <div className="h-48 animate-pulse rounded-lg border border-border bg-panel" />
      </div>
    </AppShell>
  );
}
