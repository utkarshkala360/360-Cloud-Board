import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { 
  CheckCircle2, 
  Database, 
  Sparkles, 
  ArrowUpRight,
  Clock,
  CircleDot,
  AlertTriangle,
  FolderGit2
} from "lucide-react";

export default function HomePage() {
  return (
    <AppShell>
      <div className="space-y-8">
        {/* Page Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">
              System Overview & Foundation
            </h1>
            <p className="text-xs text-slate mt-1">
              Phase 1 — Core infrastructure skeleton and deliberate design system baseline.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/api/health"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink shadow-2xs hover:bg-muted hover:text-primary transition-colors"
            >
              <Database className="h-3.5 w-3.5 text-primary" />
              <span>Verify /api/health</span>
              <ArrowUpRight className="h-3 w-3 text-slate" />
            </a>
          </div>
        </div>

        {/* Semantic Status Badge Showcase */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-panel p-3 shadow-2xs">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-status-todo-bg text-status-todo">
              <CircleDot className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] font-medium text-slate">Category: To Do</div>
              <div className="text-xs font-semibold text-ink">#8B8FA3 Neutral</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-panel p-3 shadow-2xs">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-status-in-progress-bg text-status-in-progress">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] font-medium text-slate">Category: In Progress</div>
              <div className="text-xs font-semibold text-ink">#E08D29 Amber</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-panel p-3 shadow-2xs">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-status-done-bg text-status-done">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] font-medium text-slate">Category: Done</div>
              <div className="text-xs font-semibold text-ink">#2DA44E Green</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-panel p-3 shadow-2xs">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-status-blocked-bg text-status-blocked">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] font-medium text-slate">Category: Blocked</div>
              <div className="text-xs font-semibold text-ink">#CF222E Red</div>
            </div>
          </div>
        </div>

        {/* Deliberate Empty State Moment Card */}
        <div className="rounded-xl border border-border bg-panel p-8 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
            <FolderGit2 className="h-7 w-7" />
          </div>
          
          <h2 className="font-heading text-lg font-bold text-ink">
            Foundation Ready — Ready for Phase 2
          </h2>
          
          <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-slate">
            The infrastructure skeleton is connected with serverless-safe cached Mongoose connections, 
            Next.js App Router, strict TypeScript typing, and our custom design system tokens.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-slate">
              <Sparkles className="h-3 w-3 text-primary" />
              Custom Indigo-Violet Tokens
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-slate">
              Inter + Plus Jakarta Sans
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-slate">
              Serverless-Safe DB Cache
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-slate">
              Immutable History Engine Architecture
            </span>
          </div>
        </div>

        {/* Architectural Truth Snapshot */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-border bg-panel p-5 space-y-2">
            <h3 className="font-heading text-sm font-semibold text-ink">
              Core Platform Principles
            </h3>
            <ul className="text-xs text-slate space-y-1.5 list-disc list-inside">
              <li>All permission checks enforced server-side.</li>
              <li>Org + Team scoped queries across all collections.</li>
              <li>Single generic Work Item engine with per-team display labels.</li>
              <li>Field-level immutable change history.</li>
            </ul>
          </div>

          <div className="rounded-lg border border-border bg-panel p-5 space-y-2">
            <h3 className="font-heading text-sm font-semibold text-ink">
              Additive Modules Setup
            </h3>
            <ul className="text-xs text-slate space-y-1.5 list-disc list-inside">
              <li><strong className="text-ink">Module A (Customer Journey)</strong>: Macro stages on Org Customer.</li>
              <li><strong className="text-ink">Module B (Product Lifecycle)</strong>: Macro stages on Org Initiative.</li>
              <li>Modules never alter local team workflows or custom fields.</li>
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
