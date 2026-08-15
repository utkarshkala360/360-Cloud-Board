import { AppShell } from "@/components/layout/app-shell";

export default function Loading() {
  return (
    <AppShell>
      <div className="space-y-6">
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="space-y-2">
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          <div className="h-3 w-64 animate-pulse rounded bg-muted" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          <div className="h-72 animate-pulse rounded-lg border border-border bg-panel" />
          <div className="space-y-4">
            <div className="h-48 animate-pulse rounded-lg border border-border bg-panel" />
            <div className="h-48 animate-pulse rounded-lg border border-border bg-panel" />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
