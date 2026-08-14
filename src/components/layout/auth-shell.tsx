import React from "react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-xs">
            360
          </div>
          <span className="font-heading text-lg font-bold tracking-tight text-ink">
            Cloud Board
          </span>
        </div>

        <div className="rounded-xl border border-border bg-panel p-6 shadow-xs sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="font-heading text-xl font-bold tracking-tight text-ink">
              {title}
            </h1>
            <p className="mt-1 text-xs text-slate">{subtitle}</p>
          </div>
          {children}
        </div>

        <p className="mt-5 text-center text-xs text-slate">{footer}</p>
      </div>
    </div>
  );
}
