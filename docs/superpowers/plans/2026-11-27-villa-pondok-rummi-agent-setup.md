# Villa Pondok Rummi Professional Agent Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish a complete, verified Antigravity AI coding agent workspace (`AGENTS.md`, 5 modular `docs/` blueprints, 3 TDD-verified custom workspace skills, curated external GitHub skills, and initialized Git repository) for Villa Pondok Rummi before application coding begins.

**Architecture:** Use Antigravity's progressive-disclosure hierarchy — a concise always-on root `AGENTS.md` (< 8 KB) routing agents to 5 focused Single Source of Truth specs in `docs/` and on-demand skills in `.agents/skills/`. External GitHub skills (`impeccable`, `shadcn`, and non-Cache-Components `vercel/next.js` skills) are installed cleanly into `.agents/skills/` with zero architectural contradictions.

**Tech Stack (Documented Target & Setup Tools):** Next.js (Classic App Router, TypeScript strict), Tailwind CSS v4, shadcn/ui, Zod, Supabase (Postgres + `btree_gist` + `pg_cron` + Auth `@supabase/ssr` + Storage + RLS), `exceljs`, Vercel + Supabase Cloud; Git + PowerShell + `npx`/git for workspace setup.

**Spec:** `docs/superpowers/specs/2026-11-27-villa-pondok-rummi-agent-setup-design.md`

## Global Constraints

- Workspace root is `c:\Projects\Villa` on Windows (PowerShell); do not scaffold Next.js product code (`package.json`, `app/`, `src/`) in this setup phase.
- Single root rule file `AGENTS.md` only (no duplicate `GEMINI.md`), strictly under 8,192 bytes (< 8 KB) to preserve Antigravity's 20,000-token rules budget.
- Every skill in `.agents/skills/<name>/SKILL.md` must have valid YAML frontmatter with lowercase-hyphenated `name` and third-person `description`; custom skills must start `description` with `"Use when..."` describing triggers only (never summarizing the workflow).
- Application target uses **Classic Next.js App Router** (`revalidateTag`/`revalidatePath` + dynamic `@supabase/ssr` routes; `cacheComponents` disabled). Never install `next-cache-components-*` or `next-partial-prefetching-optimizer` skills.
- Full **Bahasa Indonesia** for all UI text, seed data, WhatsApp templates, and validation copy (`Rp`, `id-ID`, default `Asia/Jakarta` WIB).
- Zero Supabase RLS anti-patterns anywhere in docs or skills: no `auth.role()`, no `user_metadata` in authorization, no `TO authenticated` without `private.is_admin()`, every `UPDATE` policy paired with `SELECT` + `USING` + `WITH CHECK`, and `payment-proofs` strictly private via Signed URLs.
- Strict **Warm Tropical Minimalist (Linen & Earth)** aesthetic and explicit Anti-AI-Slop rules across `AGENTS.md`, `docs/04-design-system.md`, and `villa-design-system/SKILL.md`.

## Review Focus

1. **Cross-document schema/enum drift:** Status names (`awaiting_payment`, `awaiting_confirmation`, `confirmed`, `completed`, `cancelled`, `expired`), payment types (`dp`, `pelunasan`, `tambahan`, `refund`), table names, and RPC names must match identically across `AGENTS.md`, `docs/01-prd.md`, `docs/02-architecture.md`, `docs/03-database-schema.md`, and `.agents/skills/`. Verified in Task 8.
2. **Broken relative links or malformed skill frontmatter:** Every markdown file link in `AGENTS.md`/`docs/` must resolve to an existing file, and every `.agents/skills/*/SKILL.md` must parse clean YAML `name` and `description`. Verified in Task 7 & Task 8.
3. **Conflicting external skills installed by CLI:** `vercel/next.js` bundles `next-cache-components-*` skills that contradict our Classic App Router decision; installation must inspect and exclude/remove any incompatible Cache Components skill. Verified in Task 7.
4. **Windows line-ending / path & `.gitignore` mishaps:** `.gitignore` must ignore Next.js/Node/Supabase secrets (`.env*`, `.next/`, `node_modules/`) while tracking `AGENTS.md`, `docs/`, and `.agents/skills/`. Verified in Task 1 & Task 8.
5. **Custom skill rationalization loopholes:** Custom skills (`villa-design-system`, `villa-booking-domain`, `supabase-security-rls`) must actually prevent baseline agent failures (AI-slop styling, naive non-atomic availability checks, `auth.role()` / public booking table exposure) under realistic pressure scenarios. Verified via RED-GREEN subagent tests in Task 6.

---

### Task 1: Repository Foundation (`git init`, `.gitignore`, `README.md`)

**Files:**
- Create: `c:\Projects\Villa\.gitignore`
- Create: `c:\Projects\Villa\README.md`
- Existing: `c:\Projects\Villa\docs\superpowers\specs\2026-11-27-villa-pondok-rummi-agent-setup-design.md`
- Existing: `c:\Projects\Villa\docs\superpowers\plans\2026-11-27-villa-pondok-rummi-agent-setup.md`

**Interfaces:**
- Produces: Initialized Git repository on `main`, ignore rules compatible with Next.js + Supabase + Antigravity, and human entry-point `README.md`.

- [ ] **Step 1: Initialize Git repository on `main`**
  Run: `git init -b main` in `c:\Projects\Villa`
  Expected: `Initialized empty Git repository in C:/Projects/Villa/.git/`

- [ ] **Step 2: Create `.gitignore`**
  Ignore Node/Next.js build artifacts (`node_modules/`, `.next/`, `out/`, `build/`, `.vercel/`), secrets (`.env`, `.env*.local`, `!.env.example`), Supabase local temp (`supabase/.temp/`, `supabase/.branches/`), logs, and OS files (`.DS_Store`, `Thumbs.db`). Do **not** ignore `.agents/`, `docs/`, or `AGENTS.md`.

- [ ] **Step 3: Create `README.md`**
  Concise Indonesian developer overview of **Villa Pondok Rummi** explaining the repository layout (`AGENTS.md`, `docs/01–05`, `.agents/skills/`), active Antigravity plugins, installed GitHub skills, and how to start Phase 0 using `docs/05-implementation-roadmap.md`.

- [ ] **Step 4: Verify git tracking & commit foundation**
  Run: `git status --short` -> confirm `.gitignore`, `README.md`, and `docs/superpowers/` are tracked cleanly, then commit `chore: initialize repository and design specifications`.

---

### Task 2: Root Agent Constitution (`AGENTS.md`)

**Files:**
- Create: `c:\Projects\Villa\AGENTS.md`

**Interfaces:**
- Consumes: `docs/01-prd.md`..`docs/05-implementation-roadmap.md` paths and `.agents/skills/` names.
- Produces: Always-on Antigravity workspace rule file (< 8 KB).

- [ ] **Step 1: Write `AGENTS.md`**
  Include tightly structured sections:
  1. Project Identity & Stack Contract (Next.js Classic App Router, TypeScript strict, Tailwind v4, shadcn/ui, Zod, Supabase Postgres/Auth/Storage/RLS, Vercel + Supabase Cloud, full Bahasa Indonesia UI).
  2. Single Source of Truth Document Map (`docs/01-prd.md` through `docs/05-implementation-roadmap.md`) — instructing agents to read ONLY the relevant doc(s) before coding.
  3. Mandatory Skill Routing Table (when to invoke `villa-design-system`, `villa-booking-domain`, `supabase-security-rls`, `impeccable`, `shadcn`, `react-best-practices`, `supabase`, `supabase-postgres-best-practices`, `context7-mcp`, `verification-before-completion`).
  4. Non-Negotiable Architecture & Security Guardrails (zero `anon` access to `bookings`/`customers`/`payments`; private `payment-proofs` + Signed URLs; `private.is_admin()` with `TO authenticated`; no `auth.role()` / `user_metadata`; atomic RPCs for booking/reschedule/verification; no `cacheComponents: true`).
  5. Non-Negotiable UI/UX & Anti-AI-Slop Guardrails (Warm Tropical Minimalist Linen & Earth tokens; photography-first; zero purple/neon gradients, zero glassmorphism card overuse, zero marketing fluff badges).
  6. Execution & Verification Protocol (small vertical slices, Context7 before guessing library APIs, typecheck/lint/build/browser check before claiming done).

- [ ] **Step 2: Verify `AGENTS.md` size budget**
  Run PowerShell check: `(Get-Item AGENTS.md).Length`
  Expected: strictly `< 8192` bytes (well below Antigravity's 24 KB cap).

- [ ] **Step 3: Commit `AGENTS.md`**
  `git add AGENTS.md && git commit -m "docs: add root AGENTS.md workspace constitution"`

---

### Task 3: Product Requirements & Technical Architecture (`docs/01-prd.md`, `docs/02-architecture.md`)

**Files:**
- Create: `c:\Projects\Villa\docs\01-prd.md`
- Create: `c:\Projects\Villa\docs\02-architecture.md`

**Interfaces:**
- Consumes: Master design spec `docs/superpowers/specs/2026-11-27-villa-pondok-rummi-agent-setup-design.md`.
- Produces: Authoritative feature specs, state machine, route map, Server Action contracts, caching & security architecture referenced by Tasks 4–6.

- [ ] **Step 1: Write `docs/01-prd.md`**
  Cover:
  - Executive summary & business model (1 whole-villa unit, Bahasa Indonesia, manual transfer + Click-to-WhatsApp).
  - Complete functional specifications & acceptance criteria for all **6 Customer modules**: (1) Homepage, (2) Villa Info & Gallery, (3) Availability Checker & Live Price Calculator, (4) Booking Form with Anti-Spam Guardrails, (5) Payment Instructions & Proof Upload, (6) Guest Status Tracker (`/cek-pesanan`).
  - Complete functional specifications & acceptance criteria for all **7 Admin modules**: (1) KPI Dashboard & Verification Queue, (2) Booking Management (including manual booking, in-place reschedule, discounts & extra charges), (3) Schedule Calendar (`blocked_dates` & `special_rates`), (4) Customer Directory & History, (5) Payment Ledger (DP, Pelunasan, Tambahan, Refund, proof preview, verification/rejection), (6) Reports (Daily/Monthly/Yearly/Custom, Cash Received vs Gross Booking Value vs Occupancy Rate vs Outstanding Balance, Print PDF + Excel `.xlsx`/CSV export), (7) Dynamic Villa Settings (Identity, Rates/Policies, Facilities, Gallery, Bank & WhatsApp).
  - Authoritative Booking State Machine table (`awaiting_payment`, `awaiting_confirmation`, `confirmed`, `completed`, `cancelled`, `expired`), payment verification auto-confirm & proof-rejection hold reset rules, and Click-to-WhatsApp message templates.

- [ ] **Step 2: Write `docs/02-architecture.md`**
  Cover:
  - System overview diagram (Mermaid) showing Browser -> Next.js App Router (Vercel) -> Supabase Postgres / Auth / Storage.
  - Exact Next.js App Router folder layout (`src/app/(public)/...`, `src/app/(admin)/admin/...`, `src/features/*`, `src/lib/supabase/*`, `src/lib/whatsapp.ts`, `src/lib/pricing.ts`).
  - Classic App Router rendering & caching policy (`revalidateTag` tags: `villa-settings`, `villa-facilities`, `villa-gallery`; dynamic rendering via `@supabase/ssr` for `/admin/*` and `/cek-pesanan`; explicit rationale for NOT enabling `cacheComponents`).
  - Supabase client topology (`browser.ts` publishable key, `server.ts` SSR cookie client, `admin.ts` strictly server-only secret key for validated guest RPCs & signed URLs — never imported in client components).
  - Admin Auth middleware/proxy pattern (`getUser()` / `getClaims()` verification + `admin_users` check, redirect unauthenticated users to `/admin/login`).
  - Server Actions & Route Handlers contracts (Zod validation, salted IP hashing via `RATE_LIMIT_SALT`, honeypot, uniform error messages, private Storage upload + Signed URL generation).
  - Reporting & export architecture (`@media print` clean A4 report layout + Route Handler `/api/admin/reports/export` streaming `.xlsx` via `exceljs` and `.csv`).
  - Environment variables contract (`.env.example` keys, separating `NEXT_PUBLIC_*` from server-only secrets).

- [ ] **Step 3: Verify completeness & commit**
  Verify all 6 Customer + 7 Admin modules and exact status/RPC names match the design spec, then commit `docs: add PRD and Next.js + Supabase architecture blueprint`.

---

### Task 4: Database Schema & Design System (`docs/03-database-schema.md`, `docs/04-design-system.md`)

**Files:**
- Create: `c:\Projects\Villa\docs\03-database-schema.md`
- Create: `c:\Projects\Villa\docs\04-design-system.md`

**Interfaces:**
- Consumes: `docs/01-prd.md` & `docs/02-architecture.md` contracts.
- Produces: Complete PostgreSQL DDL/RLS/RPC/Seed blueprint and Warm Tropical Minimalist Design System blueprint referenced by Tasks 5–6.

- [ ] **Step 1: Write `docs/03-database-schema.md`**
  Cover:
  - Mermaid ERD across all 10 tables (`villa_settings`, `villa_facilities`, `villa_gallery`, `special_rates`, `blocked_dates`, `customers`, `bookings`, `payments`, `admin_users`, `rate_limit_events`).
  - Extensions (`btree_gist`, `pg_cron`, `pgcrypto`) and enums (`booking_status`, `payment_type`, `payment_status`, `gallery_category`).
  - Full PostgreSQL DDL with exact columns, constraints (`stay_range` generated `daterange`, GiST partial exclusion constraint, positive `payments.amount`, `discount_amount <= subtotal_amount`, `total_amount = subtotal_amount - discount_amount + extra_charge_amount`), and indexes (including FK indexes and reporting date indexes).
  - Security architecture: `private.is_admin()` helper in unexposed `private` schema, `RLS` enabled on all 10 tables with modern Supabase rules (`TO authenticated` / `TO anon`, zero `auth.role()`, zero `user_metadata`, `USING` + `WITH CHECK` on `UPDATE`, explicit `REVOKE ALL` / scoped grants on `SECURITY DEFINER` RPCs).
  - Atomic PostgreSQL RPCs & views: `expire_stale_holds()`, `get_public_availability(p_from, p_to)`, `create_guest_booking(...)`, `create_admin_booking(...)`, `reschedule_booking(...)`, `verify_payment(...)`, `reject_payment(...)`, `get_financial_report(p_start, p_end)` (cash-basis received, check-in booking value, intersected-night occupancy, outstanding balance).
  - Supabase Storage bucket & RLS policies (`villa-gallery` public read + admin write/upsert; `payment-proofs` private with admin/server-only access and Signed URLs).
  - `pg_cron` 15-minute maintenance job (`expire_stale_holds()` + prune `rate_limit_events` > 24h).
  - Realistic Bahasa Indonesia initial seed SQL for Villa Pondok Rummi.

- [ ] **Step 2: Write `docs/04-design-system.md`**
  Cover:
  - Design philosophy: **Warm Tropical Minimalist (Linen & Earth)** for Customer editorial hospitality + **Quiet Operational Clarity** for Admin.
  - Complete color token system (hex + OKLCH + Tailwind v4 `@theme inline` & shadcn semantic CSS variables `--background`, `--foreground`, `--primary`, `--secondary`, `--muted`, `--accent`, `--border`, plus muted earthy semantic status tokens).
  - Typography scale & pairing (`Cormorant Garamond` / `Instrument Serif` display serif on Customer hero/headings only; `Plus Jakarta Sans` UI/body/Admin with mandatory `tabular-nums` on Rupiah, dates, and KPIs).
  - Spacing, layout grid, container widths, border radii (`rounded-sm` / `rounded-md` / `rounded-lg`, restrained), hairline borders (`1px solid #E5DDD0`), shadow ban (flat/hairline elevation, subtle shadow only on popovers/modals).
  - Page-by-page layout blueprints (ASCII/structured wireframes) for Customer Homepage, Gallery & Facilities, Availability & Booking flow, `/cek-pesanan` Status & Payment Upload, plus Admin Shell, Dashboard, Bookings Table/Drawer, Schedule Calendar, Payments, Reports (including `@media print` A4 spec), and Villa Settings.
  - Component states (Loading skeletons in warm sand, Empty states in helpful Indonesian copy, Error alerts, Mobile sticky booking bar & Admin mobile navigation).
  - Explicit **Anti-AI-Slop Ban List** with concrete Bad vs Good examples.

- [ ] **Step 3: Verify zero RLS anti-patterns & commit**
  Scan `docs/03-database-schema.md` for `auth.role()` or `user_metadata` in policies (expected: 0 violations except explicit "DO NOT USE" warnings), then commit `docs: add database schema and Warm Tropical Minimalist design system`.

---

### Task 5: Implementation Roadmap & Prompt Playbook (`docs/05-implementation-roadmap.md`)

**Files:**
- Create: `c:\Projects\Villa\docs\05-implementation-roadmap.md`

**Interfaces:**
- Consumes: `docs/01-prd.md`..`docs/04-design-system.md` and `AGENTS.md`.
- Produces: Phase-by-phase build roadmap (Phase 0–7) with exact file targets, verification gates, and copy-paste prompts for future sessions.

- [ ] **Step 1: Write `docs/05-implementation-roadmap.md`**
  Structure 8 sequential phases (Phase 0: Next.js + Tailwind v4 + shadcn/ui + Warm Theme Foundation -> Phase 1: Supabase Schema, RLS, Storage & Seed -> Phase 2: Public Homepage, Gallery & Dynamic Villa Data -> Phase 3: Availability Calendar, Price Calculator & Guest Booking -> Phase 4: Guest Status Lookup (`/cek-pesanan`), Proof Upload & Click-to-WA -> Phase 5: Admin Auth, Dashboard & Booking Management (incl. Reschedule/Discounts) -> Phase 6: Schedule Calendar, Customers, Payments, Reports (PDF/Excel) & Villa Settings -> Phase 7: Anti-AI-Slop Polish, Accessibility, E2E Verification & Vercel Production Deploy).
  Each phase specifies: prerequisites, docs/skills to load, concrete deliverables, verification commands, and a ready-to-paste Indonesian prompt for the user.

- [ ] **Step 2: Commit roadmap**
  `git add docs/05-implementation-roadmap.md && git commit -m "docs: add phased implementation roadmap and prompt playbook"`

---

### Task 6: Custom Project Skills with TDD Verification (`.agents/skills/`)

**Files:**
- Create: `c:\Projects\Villa\.agents\skills\villa-design-system\SKILL.md`
- Create: `c:\Projects\Villa\.agents\skills\villa-booking-domain\SKILL.md`
- Create: `c:\Projects\Villa\.agents\skills\supabase-security-rls\SKILL.md`

**Interfaces:**
- Consumes: `docs/01-prd.md`..`docs/04-design-system.md`, `writing-skills` TDD discipline.
- Produces: 3 concise (< 500 words each), trigger-optimized Antigravity skills proven against baseline pressure tests.

- [ ] **Step 1 (RED): Run baseline pressure scenarios WITHOUT custom skills**
  Dispatch 3 parallel read-only subagents (`research`) simulating realistic coding-prompt pressures for:
  1. Building the Villa Pondok Rummi homepage hero & booking CTA quickly (testing AI-slop temptation).
  2. Writing the guest booking submission + admin proof rejection handler quickly (testing non-atomic overlap check, missing hold reset, wrong DP/extra-charge formula).
  3. Writing Supabase RLS policies + `/cek-pesanan` guest lookup + proof upload storage bucket quickly (testing `auth.role()`, public `bookings` SELECT, public storage bucket).
  Document observed baseline failures & rationalizations.

- [ ] **Step 2 (GREEN): Write the 3 custom skills targeting observed baseline failures**
  Author each `SKILL.md` with:
  - Strict YAML frontmatter (`name` lowercase-hyphenated; `description` third-person starting with `"Use when..."`, trigger-only, NO workflow summary).
  - Positive contract/recipe + explicit rationalization counters & Red Flags for discipline failures.
  - Cross-references to `docs/` paths (plain paths, no `@` force-loads) and sibling skills (`impeccable`, `shadcn`, `supabase-postgres-best-practices`).

- [ ] **Step 3 (GREEN VERIFY): Re-run the exact same 3 pressure scenarios WITH the new skills**
  Dispatch 3 parallel fresh subagents (`research`) instructed to read the corresponding `SKILL.md` before answering the identical pressure prompt. Verify every baseline violation is eliminated; refactor if any loophole appears and re-verify.

- [ ] **Step 4: Commit verified custom skills**
  `git add .agents/skills/villa-design-system .agents/skills/villa-booking-domain .agents/skills/supabase-security-rls && git commit -m "feat: add TDD-verified Villa Pondok Rummi custom workspace skills"`

---

### Task 7: Install Verified External GitHub Skills into `.agents/skills/`

**Files:**
- Create (via CLI/git extract): `.agents/skills/` entries from:
  - `pbakaus/impeccable`
  - `shadcn-ui/ui` (`skills/shadcn`)
  - `vercel/next.js` (compatible workflow skills only — e.g. `next-dev-loop`, `next-bundle-optimizer`; **excluding** `next-cache-components-*` and `next-partial-prefetching-optimizer`)

**Interfaces:**
- Consumes: GitHub repositories (`pbakaus/impeccable`, `shadcn-ui/ui`, `vercel/next.js`).
- Produces: Clean, non-conflicting external skills inside `.agents/skills/*/SKILL.md` tracked in Git (no nested `.git` folders).

- [ ] **Step 1: Inspect and install skills cleanly into `.agents/skills/`**
  Use shallow `git clone` into a temporary directory (outside workspace or OS temp) — avoiding interactive CLI hangs and ensuring exact skill selection — inspect the `skills/` folders of each repo (`pbakaus/impeccable`, `shadcn-ui/ui`, `vercel/next.js`), copy ONLY verified non-conflicting skills into `c:\Projects\Villa\.agents\skills\`, and clean up temp clones.

- [ ] **Step 2: Validate every installed `SKILL.md` frontmatter and check for conflicts**
  Run a PowerShell validation script over all `.agents/skills/*/SKILL.md`:
  - Confirm every folder contains `SKILL.md` with valid `name:` and `description:` YAML frontmatter.
  - Confirm ZERO nested `.git` directories exist inside `.agents/skills/`.
  - Confirm ZERO Cache-Components-conflicting skills (`next-cache-components*`, `next-partial-prefetching*`) exist.

- [ ] **Step 3: Update `AGENTS.md` and `README.md` with exact installed skill names if needed & commit**
  Ensure the exact folder/skill names installed from `impeccable`, `shadcn`, and `vercel/next.js` match what `AGENTS.md` and `README.md` reference, then commit `chore: install external GitHub agent skills (impeccable, shadcn, next.js)`.

---

### Task 8: Whole-Workspace Verification & Final Review

**Files:**
- Verify all files in `c:\Projects\Villa`

- [ ] **Step 1: Run automated workspace integrity verification (PowerShell)**
  Single chained verification script checking:
  1. `AGENTS.md` size `< 8192` bytes and no duplicate `GEMINI.md`.
  2. All relative markdown links in `AGENTS.md`, `README.md`, and `docs/*.md` resolve to real files.
  3. All `.agents/skills/*/SKILL.md` have valid YAML frontmatter (`name` + `description`).
  4. Consistency check across `docs/` and custom skills for canonical statuses (`awaiting_payment`, `awaiting_confirmation`, `confirmed`, `completed`, `cancelled`, `expired`) and RPC names (`create_guest_booking`, `reschedule_booking`, `verify_payment`, `reject_payment`, `get_public_availability`, `get_financial_report`).
  5. `git status` clean and `git log --oneline` shows clean atomic commits.

- [ ] **Step 2: Dispatch fresh final reviewer subagent (`research`)**
  Audit the complete workspace against `docs/superpowers/specs/2026-11-27-villa-pondok-rummi-agent-setup-design.md` and report any discrepancies or gaps; fix any real findings before final report.
