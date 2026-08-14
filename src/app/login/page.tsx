"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { GoogleIcon } from "@/components/icons/google-icon";
import { login, signInWithGoogle } from "@/app/actions/auth";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to 360 Cloud Board"
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-medium text-primary hover:text-primary-hover"
          >
            Sign up
          </Link>
        </>
      }
    >
      <form action={formAction} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-medium text-ink">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@company.com"
            className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink placeholder:text-slate focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="text-xs font-medium text-ink">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink placeholder:text-slate focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {state?.error && (
          <p
            role="alert"
            className="rounded-md bg-status-blocked-bg px-3 py-2 text-xs font-medium text-status-blocked"
          >
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="flex h-9 w-full items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate">
          or
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <form action={signInWithGoogle}>
        <button
          type="submit"
          className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-border bg-panel text-sm font-medium text-ink shadow-2xs transition-colors hover:bg-muted"
        >
          <GoogleIcon className="h-4 w-4" />
          Continue with Google
        </button>
      </form>
    </AuthShell>
  );
}
