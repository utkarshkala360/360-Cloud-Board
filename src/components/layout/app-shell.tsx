import React from "react";
import { auth } from "@/auth";
import { listNotificationsForMember } from "@/lib/notifications";
import { TopNav } from "./top-nav";
import { Sidebar } from "./sidebar";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const session = await auth();

  // Loaded server-side, per page render — same convention Phase 2 settled
  // on for session data (pages re-render on navigation; a shared layout
  // wouldn't), so the bell's contents are never more than one navigation
  // stale without needing client polling.
  const { notifications, unreadCount } = session?.user?.id
    ? await listNotificationsForMember(session.user.id)
    : { notifications: [], unreadCount: 0 };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      <TopNav session={session} initialNotifications={notifications} initialUnreadCount={unreadCount} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar orgRole={session?.user?.orgRole ?? null} />
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
