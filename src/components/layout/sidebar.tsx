"use client";

import React from "react";
import Link from "next/link";
import { 
  LayoutDashboard, 
  CheckSquare, 
  Columns3, 
  Target, 
  Building2, 
  Settings, 
  Layers,
  ChevronRight,
  ShieldCheck
} from "lucide-react";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  active?: boolean;
  comingSoon?: string;
}

const navItems: NavItem[] = [
  { name: "Org Dashboard", href: "/", icon: LayoutDashboard, active: true },
  { name: "Work Items", href: "/work-items", icon: CheckSquare, comingSoon: "Phase 3" },
  { name: "Boards & Sprints", href: "/boards", icon: Columns3, comingSoon: "Phase 4" },
  { name: "Initiatives", href: "/initiatives", icon: Target, badge: "Module B", comingSoon: "Phase 6" },
  { name: "Customers", href: "/customers", icon: Building2, badge: "Module A", comingSoon: "Phase 6" },
  { name: "Settings & RBAC", href: "/settings", icon: Settings, comingSoon: "Soon" },
];

export function Sidebar() {
  return (
    <aside className="w-64 shrink-0 border-r border-border bg-panel flex flex-col justify-between min-h-[calc(100vh-3.5rem)]">
      {/* Upper Navigation */}
      <div className="p-3 space-y-6">
        {/* Team Selector Placeholder */}
        <div className="rounded-lg border border-border/80 bg-surface/60 p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate px-1 mb-1">
            Current Context
          </div>
          <button
            type="button"
            disabled
            title="Team switching arrives once multi-team data exists"
            className="flex w-full cursor-not-allowed items-center justify-between rounded-md bg-panel px-2.5 py-1.5 text-xs font-medium text-ink opacity-60 shadow-2xs border border-border"
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span>Engineering (Dev)</span>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-slate" />
          </button>
        </div>

        {/* Primary Links */}
        <nav className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate px-3 mb-2">
            Navigation
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;

            if (item.comingSoon) {
              return (
                <div
                  key={item.name}
                  title={`${item.name} lands in ${item.comingSoon}`}
                  aria-disabled="true"
                  className="group flex cursor-not-allowed items-center justify-between rounded-md px-3 py-2 text-xs font-medium text-slate opacity-60"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-slate" />
                    <span>{item.name}</span>
                  </div>
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-slate">
                    {item.comingSoon}
                  </span>
                </div>
              );
            }

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`group flex items-center justify-between rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  item.active
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-ink hover:bg-muted text-slate hover:text-ink"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${item.active ? "text-primary" : "text-slate group-hover:text-ink"}`} />
                  <span>{item.name}</span>
                </div>
                {item.badge && (
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-slate">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer / System Status */}
      <div className="p-3 border-t border-border bg-surface/40">
        <div className="flex items-center justify-between text-[11px] text-slate px-2 py-1">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-status-done" />
            <span className="font-medium text-ink">Serverless RBAC</span>
          </div>
          <span className="text-[10px] font-mono text-slate">v0.5-p1</span>
        </div>
        <div className="mt-1 flex items-center gap-1.5 px-2 text-[10px] text-slate">
          <Layers className="h-3 w-3 text-slate" />
          <span>Core Platform Skeleton</span>
        </div>
      </div>
    </aside>
  );
}
