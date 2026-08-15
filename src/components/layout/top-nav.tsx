"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import type { Session } from "next-auth";
import {
  Building,
  Search,
  HelpCircle,
  LogOut
} from "lucide-react";
import { NotificationBell } from "./notification-bell";
import type { NotificationView } from "@/lib/notifications";

function initials(label: string) {
  return label
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function TopNav({
  session,
  initialNotifications = [],
  initialUnreadCount = 0,
}: {
  session: Session | null;
  initialNotifications?: NotificationView[];
  initialUnreadCount?: number;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-border bg-panel px-4 sm:px-6">
      {/* Brand & Organization */}
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-semibold shadow-xs">
          360
        </div>
        <div className="flex items-center gap-2">
          <span className="font-heading text-base font-bold tracking-tight text-ink">
            Cloud Board
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-slate">
            <Building className="h-3 w-3" />
            Org: 360 Degree Cloud
          </span>
        </div>
      </div>

      {/* Center Search - Scoped per PRD §7.1 */}
      <div className="hidden md:flex items-center w-80 max-w-md">
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate" />
          <input
            type="text"
            placeholder="Search arrives in a later phase..."
            title="Team-scoped search lands once Work Items exist"
            className="h-9 w-full cursor-not-allowed rounded-md border border-border bg-surface pl-9 pr-3 text-xs text-ink placeholder:text-slate focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            disabled
          />
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {session?.user && (
          <NotificationBell
            initialNotifications={initialNotifications}
            initialUnreadCount={initialUnreadCount}
          />
        )}
        <button
          type="button"
          disabled
          aria-label="Help & Documentation"
          title="Help & docs are not written yet"
          className="cursor-not-allowed rounded-md p-1.5 text-slate opacity-50"
        >
          <HelpCircle className="h-4 w-4" />
        </button>

        <div className="h-4 w-px bg-border mx-1" />

        {!session?.user && (
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
          >
            Log in
          </Link>
        )}

        {session?.user && (
          <div className="flex items-center gap-2 pl-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold">
              {initials(session.user.name || session.user.email || "?")}
            </div>
            <div className="hidden lg:flex flex-col text-left text-xs">
              <span className="font-medium text-ink leading-tight">
                {session.user.name || session.user.email}
              </span>
              <span className="text-[11px] text-slate">
                {session.user.orgRole === "org_admin" ? "Org Admin" : "Member"}
              </span>
            </div>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="rounded-md p-1.5 text-slate transition-colors hover:bg-muted hover:text-ink"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
