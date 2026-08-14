# Architecture & System Contract — 360 Cloud Board

This document is the living contract for **360 Cloud Board**. It is updated at the conclusion of every build phase and serves as the single architectural truth across all sessions.

---

## 1. Overview

**360 Cloud Board** is an internal system of record for work and customer interaction used across every function in the company (Dev, QA, BA, Customer Support, Customer Success, Sales, Marketing). 

It bridges multi-team workflows by:
1. Providing a generic, customizable Work Item engine with per-team display labels and custom fields.
2. Allowing direct cross-team linking (e.g., Support Ticket linked to a Dev Task).
3. Providing additive, optional Org-level modules for the **Customer Journey** (Module A) and **Product Lifecycle** (Module B) without overriding local team processes.

---

## 2. Tech Stack & Key Decisions

| Layer | Technology | Decision Rationale |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router) + TypeScript | Modern server components, typed route handlers, server actions, and high-performance SSR. |
| **Database** | MongoDB Atlas via Mongoose | Flexible document model accommodating customizable workflows, extensible custom fields per team, and an append-only audit trail. |
| **Hosting** | Vercel | Ephemeral, scalable edge/serverless compute with native Next.js optimization. |
| **Styling** | Tailwind CSS v4 + shadcn/ui | Component flexibility and tokenized design system without runtime CSS overhead. |
| **Icons** | Lucide React | Consistent, lightweight SVG icon suite for internal dashboards. |
| **Validation** | Zod | End-to-end schema validation at API boundaries and form inputs. |
| **Auth** | NextAuth.js / Auth.js v5 (`next-auth@beta`) | Unified authentication supporting credentials and Google SSO with RBAC enforcement. JWT session strategy — no adapter, no separate `accounts`/`sessions` collections; Google identities resolve to the same `Member` collection as credentials signups. |
| **Password hashing** | `bcryptjs` | Pure-JS bcrypt implementation — avoids native `node-gyp` build requirements for `bcrypt` on Windows dev machines and serverless build images, while producing standard bcrypt hashes. |
| **File Storage**| Vercel Blob (Phase 10)| Direct attachment uploads with server-side validation. |

### Architectural Decision: Serverless-Safe Cached MongoDB Connection
- **Challenge:** Vercel functions are stateless and ephemeral. Creating a new Mongoose connection per request causes connection pool exhaustion on MongoDB Atlas and adds severe latency to cold starts.
- **Solution:** We implement a connection caching pattern on `globalThis.mongooseConnection` in [`src/lib/mongodb.ts`](file:///c:/Users/Utkarsh/OneDrive%20-%20360%20DEGREE%20CLOUD%20TECHNOLOGIES%20PRIVATE%20LIMITED/Documents/Github/360-Cloud-Board/src/lib/mongodb.ts). Warm serverless invocations reuse the established connection instantly, while cold starts share a single pending connection promise across concurrent requests. If connection fails, the promise is reset to enable graceful retries on subsequent requests.

### Architectural Decision: Mongoose for Schema Modeling
- **Rationale:** While MongoDB is schema-flexible, internal multi-team enterprise tools require strict schema invariants (e.g. Org ID scoping, audit log immutability, enum validation for status categories). Mongoose provides middleware hooks, strong schema validation, and typed document models while preserving schema extensibility for custom team fields.

---

## 3. Non-Negotiables

These rules are **absolute** and checked against at the end of every phase:

1. **Server-side permission checks**: Every permission check happens server-side (API route / server action). A direct API call from an unauthorized role must fail exactly like a blocked UI action would.
2. **No secrets in source control**: All credentials via environment variables; `.env.example` lists names only, never real values.
3. **Passwords hashed (bcrypt)**: Never stored or logged in plaintext.
4. **Org+Team scoped queries**: Every query returning Team, Work Item, or Customer data is scoped by Organization and Team, even though v1 has one Organization — write every query as if there were many.
5. **Append-only change history**: No route may update or delete a history record, for any role, including Org Admin.
6. **Generic engine, no bespoke paths**: New Team types or Work Item templates are added through the existing generic engine (config), never a hard-coded path for one team.
7. **Real UI states**: Every UI view ships with real loading, empty, and error states — no screen may show nothing or spin forever.
8. **Clean build**: `npm run build` passes cleanly before a phase is considered done.

---

## 4. Data Model

### `Organization` (implemented, Phase 2)
| Field | Type | Notes |
| :--- | :--- | :--- |
| `key` | `string`, unique | Always `"singleton"` (ORG-1: v1 has exactly one Organization). Gives the bootstrap flow an atomic `findOneAndUpdate` upsert target instead of a race-prone existence check. |
| `name` | `string` | Seeded as `"360 Degree Cloud Technologies"` on first bootstrap. |
| `createdAt` | `Date` | |

### `Member` (implemented, Phase 2)
| Field | Type | Notes |
| :--- | :--- | :--- |
| `name` | `string` | |
| `email` | `string`, unique, lowercased | |
| `passwordHash` | `string`, optional | bcrypt hash. Absent for Members who only ever sign in via Google. |
| `organizationId` | `ObjectId` → `Organization` | |
| `orgRole` | `"org_admin" \| "member"` | The very first Member ever created becomes `org_admin`; every subsequent signup (credentials or Google) joins as `member`. Per-Team roles (Admin/Member/Viewer, MB-1/MB-2) are added once the `Team` model exists. |
| `createdAt` | `Date` | |

### Planned Schema Entities (later phases):
- `Team` (Team config, workflows, custom fields, display labels)
- `WorkItem` (Generic unit of work: Task, Ticket, custom fields, linkages)
- `Customer` (Org-level customer record, macro journey stage)
- `Initiative` (Org-level initiative tag, macro lifecycle stage)
- `AuditLog` / `ChangeHistory` (Immutable field-level delta entries)

---

## 5. Design System

Deliberately crafted for an internal productivity and workflow management tool (avoiding generic AI template defaults).

### 5.1 Color Palette

| Token Name | Hex Code | Purpose & Semantic Meaning |
| :--- | :--- | :--- |
| **Ink** | `#1B1F3B` | Deep navy primary text and headings. Authoritative and high contrast without harshness. |
| **Slate** | `#6B7194` | Muted secondary text, metadata labels, and inactive icon states. |
| **Surface** | `#F4F5FA` | Cool lavender-tinted background providing soft contrast with elevated panels. |
| **Panel** | `#FFFFFF` | Elevated cards, sidebars, modals, and content containers. |
| **Primary** | `#5B5FC7` | Core indigo-violet interactive accent (buttons, active navigation, focus rings). |
| **Primary Hover** | `#484CB0` | Darkened indigo-violet for hover and pressed button states. |
| **Border** | `#E2E4F0` | Subtle hairline dividers and input strokes. |
| **Muted** | `#EEF0F7` | Neutral badge fills, hover backgrounds, and chip containers. |

### 5.2 Semantic Status Colors

| Status Category | Hex Code | Background Hex | Semantic Purpose |
| :--- | :--- | :--- | :--- |
| **To Do** | `#8B8FA3` | `#F0F1F5` | Neutral cool gray — unstarted work does not create visual urgency. |
| **In Progress** | `#E08D29` | `#FEF6EC` | Focused warm amber — active work easily distinguishable on boards. |
| **Done** | `#2DA44E` | `#EAF7ED` | Confident emerald green — completed items offer a clear positive milestone. |
| **Blocked** | `#CF222E` | `#FEECEE` | Alert ruby red — highlights blockers requiring immediate resolution. |

### 5.3 Typography Pairing

- **Body & UI Font**: `Inter` (weights: 400, 500, 600) via `next/font/google`. Engineered for high legibility in dense tabular and workflow views.
- **Headings & Data Font**: `Plus Jakarta Sans` (weights: 600, 700, 800) via `next/font/google`. Crisp geometric personality for titles, metrics, and navigation headers.

### 5.4 Spacing & Border Radius Scale

- **Base Unit**: 4px
- **Scale**: `4px (1)`, `8px (2)`, `12px (3)`, `16px (4)`, `20px (5)`, `24px (6)`, `32px (8)`, `40px (10)`, `48px (12)`
- **Border Radii**:
  - Small (`--radius-sm: 6px`): Badges, tooltips, inline chips, status pills.
  - Medium (`--radius-md: 8px`): Form inputs, buttons, dropdown menus, table cards.
  - Large (`--radius-lg: 12px`): App shell containers, modals, board column containers.

---

## 6. Environment Variables

| Variable | Required | Description | Example / Format |
| :--- | :--- | :--- | :--- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string | `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority` |
| `NEXTAUTH_SECRET` | Yes | Symmetric secret NextAuth uses to encrypt/sign the JWT session cookie. Generate with `openssl rand -base64 32`. | `base64 string` |
| `GOOGLE_CLIENT_ID` | Yes (for Google Sign-In) | OAuth 2.0 Client ID from Google Cloud Console → APIs & Services → Credentials. | `xxxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Yes (for Google Sign-In) | OAuth 2.0 Client Secret paired with `GOOGLE_CLIENT_ID`. | `GOCSPX-...` |

---

## 7. Build Log

### Phase 1 — Foundation & Real Infrastructure Skeleton (August 14, 2026)
- **Scaffolded Next.js 16 + TypeScript**: Clean App Router architecture with strict typing and `@/*` path aliases.
- **Serverless MongoDB Architecture**: Built [`src/lib/mongodb.ts`](file:///c:/Users/Utkarsh/OneDrive%20-%20360%20DEGREE%20CLOUD%20TECHNOLOGIES%20PRIVATE%20LIMITED/Documents/Github/360-Cloud-Board/src/lib/mongodb.ts) with cached Mongoose connection pattern preserving connection pools across serverless function invocations.
- **Real Database Health Endpoint**: Implemented [`src/app/api/health/route.ts`](file:///c:/Users/Utkarsh/OneDrive%20-%20360%20DEGREE%20CLOUD%20TECHNOLOGIES%20PRIVATE%20LIMITED/Documents/Github/360-Cloud-Board/src/app/api/health/route.ts) executing live `db.admin().ping()` commands against MongoDB Atlas (returns 503 if disconnected/misconfigured).
- **Custom Design System Tokens**: Configured deliberate color palette (`#1B1F3B`, `#6B7194`, `#F4F5FA`, `#5B5FC7`), semantic status categories, and `Inter` + `Plus Jakarta Sans` typography pairing.
- **App Shell & Deliberate Empty State**: Created responsive TopNav, Sidebar with team context and module indicators, and intentional overview empty state.
- **Prettier & ESLint**: Configured `.prettierrc` with `prettier-plugin-tailwindcss` and ESLint flat config.
- **Verification**: Verified clean `npm run build` and live `/api/health` handling.

### Phase 1 follow-up — Honest Nav/Interaction States (August 14, 2026)
- Sidebar nav items with no backing route yet (Work Items, Boards & Sprints, Initiatives, Customers, Settings & RBAC) are no longer `<Link>`s to 404s. They render as disabled rows with a phase-labeled badge (e.g. "Phase 2", "Phase 3") and a tooltip explaining when they land.
- Top-nav search input, notification bell, help icon, team-context switcher, and the user badge are explicitly `disabled`/non-interactive with tooltips, since Auth (Phase 2) and multi-team data don't exist yet — replacing silently-dead buttons with honest disabled affordances per the "Real UI states" non-negotiable.
- Verified clean `npm run build`.

### Phase 2 — Identity, Auth & Org Bootstrap (August 14, 2026)
- **Security fix before starting:** found `.env.example` contained a real, live MongoDB Atlas connection string (username + password) instead of a name-only template — a direct violation of Non-Negotiable #2. Blanked `.env.example` to names-only, moved the real value into `.env.local` (already gitignored via the `.env*` rule), and generated a fresh local `NEXTAUTH_SECRET`.
- **NextAuth.js v5 (`next-auth@beta`), JWT sessions** wired in [`src/auth.ts`](file:///c:/Users/Utkarsh/OneDrive%20-%20360%20DEGREE%20CLOUD%20TECHNOLOGIES%20PRIVATE%20LIMITED/Documents/Github/360-Cloud-Board/src/auth.ts) with two providers: `Credentials` (email + `bcryptjs`-hashed password) and `Google`. No database adapter — both providers resolve to the same `Member` collection (Google identities are linked/created by verified email in the `signIn` callback), so there's one identity model, not a parallel NextAuth-managed one.
- **Org bootstrap** in [`src/lib/org-bootstrap.ts`](file:///c:/Users/Utkarsh/OneDrive%20-%20360%20DEGREE%20CLOUD%20TECHNOLOGIES%20PRIVATE%20LIMITED/Documents/Github/360-Cloud-Board/src/lib/org-bootstrap.ts): the singleton `Organization` is fetched via an atomic `findOneAndUpdate` upsert (`key: "singleton"`) rather than a check-then-create, and the first `Member` ever created becomes `org_admin` — every one after that is `member`.
- **`getCurrentMember()`** in [`src/lib/get-current-member.ts`](file:///c:/Users/Utkarsh/OneDrive%20-%20360%20DEGREE%20CLOUD%20TECHNOLOGIES%20PRIVATE%20LIMITED/Documents/Github/360-Cloud-Board/src/lib/get-current-member.ts): resolves the session's Member fresh from the DB (not just trusting JWT claims), memoized per-request with React's `cache()`. This is the one function every future protected route/Server Action should call.
- **Real login/signup pages** at `/login` and `/signup` (new `AuthShell` layout, reusing Phase 1 tokens) built with Server Actions + `useActionState`, following the Next.js-documented `signIn()`/`AuthError` pattern. `/dashboard` is a new protected placeholder page — `redirect("/login")` if `getCurrentMember()` returns null.
- **App Shell change (justified):** `AppShell` changed from a Client Component to an **async Server Component** that calls `auth()` and passes the session into `TopNav` as a prop, and `TopNav`'s fake "Prateek N." placeholder was replaced with the real signed-in user (avatar initials, name, org role, working sign-out). Reason: a client-side `useSession()` in `TopNav` was tried first and found stale — after a Server Action's `signIn()` redirect, the client-side Auth.js session cache doesn't refetch on its own (the redirect is a soft App Router navigation, not a full reload), so the nav kept showing "Log in" for an already-authenticated user. Resolving the session server-side per page render (Page components re-render on navigation; Layouts don't) sidesteps that staleness class entirely.
- **Verification:** `npm run build` clean. Ran a full Playwright-driven browser flow against the dev server + real Atlas cluster: unauthenticated `/dashboard` → redirects to `/login`; signup → lands on `/dashboard` with correct name/role; first-ever signup got `org_admin`, subsequent ones got `member`; TopNav shows the real user; sign-out → `/login`; re-login works; wrong password shows an inline error instead of crashing. Confirmed real `Organization` (`key: "singleton"`, name "360 Degree Cloud Technologies") and `Member` documents (bcrypt-hashed, never plaintext) directly in the `organizations`/`members` collections in Atlas, then deleted the test-run documents so the org is still unseeded for the real first signup.
- **Known gap:** Google Sign-In is fully wired but untested end-to-end — no real `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` were available in this session (per AGENTS.md, these must never be invented). Add real values to `.env.local` and Vercel to enable it.
