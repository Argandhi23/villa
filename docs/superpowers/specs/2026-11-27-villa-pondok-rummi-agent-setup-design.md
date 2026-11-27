# Design Spec: Professional Agent Setup & Blueprint — Villa Pondok Rummi

**Date:** 2026-11-27  
**Workspace:** `c:\Projects\Villa`  
**Status:** Ready for User Approval (Builder Check Completed)

---

## 1. Intent & Why

Establish a production-grade AI coding agent configuration and Single Source of Truth documentation suite inside `c:\Projects\Villa` **before** scaffolding or writing application code. When the developer later prompts the agent to implement any feature of **Villa Pondok Rummi** (Customer booking website + Admin management system), the agent will automatically operate under clear architectural boundaries, verified Supabase security patterns, exact business rules, and an authentic **Warm Tropical Minimalist** design system — eliminating drift, rework, security holes, and generic "AI slop" UI.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. Deliver a concise, high-signal root `AGENTS.md` (< 8 KB) acting as the workspace constitution (architecture guardrails, stack conventions, anti-AI-slop rules, security checklist, and document lookup map).
2. Deliver 5 modular specification documents under `docs/` covering Product (PRD), Architecture, Database Schema & RLS, Design System, and an Implementation Roadmap with ready-to-use phase prompts.
3. Deliver 3 project-specific progressive-disclosure workspace skills under `.agents/skills/`:
   - `villa-design-system`
   - `villa-booking-domain`
   - `supabase-security-rls`
4. Install curated open-source GitHub skills into `.agents/skills/` (`pbakaus/impeccable`, `shadcn-ui/ui` `shadcn` skill, and official `vercel/next.js` workflow skills) to complement the user's already-installed Antigravity plugins (`vercel-plugin`, `supabase`, `context7`, `superpowers`, `chrome-devtools-plugin`).
5. Initialize Git with a Next.js + Supabase-ready `.gitignore` and a concise workspace `README.md`.

### Non-Goals (Out of Scope for This Setup Phase)
- Do **not** run `create-next-app`, install npm application dependencies, or write Next.js `app/` / `src/` product code yet.
- Do **not** provision live Supabase cloud projects, Vercel projects, or `.env.local` secrets yet.
- Do **not** integrate payment gateways (Midtrans/Xendit) or paid WhatsApp/Email APIs — manual bank transfer + Click-to-WhatsApp (`wa.me`) is the intentional product model.

### Anti-Goals (Failure Conditions Even If Files Exist)
- A bloated `AGENTS.md` exceeding Antigravity's 24 KB limit or duplicating full specs inline (wastes context budget on every prompt).
- Vague placeholder specs ("add appropriate tables", "make UI look nice") that force future prompts to guess.
- Generic AI-slop aesthetic guidance (indigo/purple gradients, glassmorphism cards, floating decorative blobs, oversized shadows, SaaS marketing badges).
- Supabase RLS anti-patterns (`auth.role()`, `user_metadata` auth checks, public `SELECT` on PII tables, missing `WITH CHECK` on `UPDATE`, unguarded `SECURITY DEFINER` in `public`).
- Broken or unverified skill directory structures that Antigravity cannot discover.

---

## 3. Constraints

- **Host Environment:** Windows (PowerShell), workspace root `c:\Projects\Villa`.
- **Antigravity Customization Contract:**
  - Root rules: `AGENTS.md` (single root rule file; do not duplicate into `GEMINI.md` to avoid doubling the 20,000-token rules budget).
  - Workspace skills: `.agents/skills/<skill-name>/SKILL.md` with YAML frontmatter `name` (lowercase hyphenated) and `description` (third-person, starting with `"Use when..."`, describing triggers only — never summarizing the full workflow).
  - Custom skills created by us must pass TDD skill verification (baseline vs with-skill check via subagent) per `writing-skills`.
- **Target Application Stack (documented for Phase 0+):**
  - Next.js (App Router, TypeScript strict mode) using **Classic App Router caching** (`revalidateTag`/`revalidatePath` for public villa info & gallery; dynamic Server Components with `@supabase/ssr` cookies for `/admin/*` and `/cek-pesanan`; `cacheComponents` intentionally left off for clean `@supabase/ssr` cookie auth compatibility)
  - Tailwind CSS v4 + shadcn/ui (heavily themed to Warm Tropical Minimalist via semantic OKLCH/hex CSS tokens)
  - Zod (input & Server Action validation)
  - Supabase (PostgreSQL + Auth + Storage + Row Level Security + `pg_cron`)
  - Deployment target: Vercel + Supabase Cloud
  - Language: Full **Bahasa Indonesia** for all UI text, validation messages, WhatsApp templates, and seed data (`Rp`, locale `id-ID`, default timezone `Asia/Jakarta` WIB); code identifiers, database columns, and docs technical terms in clean English/Indonesian mix matching developer conventions.

---

## 4. Approaches Considered & Selected

Three setup strategies were presented to the user:
- **Opsi A:** Modular Pro Blueprint (`AGENTS.md` + 5 `docs/` + 3 custom `.agents/skills/`), leaving external GitHub skill installs manual.
- **Opsi B:** Lean single-file `docs/blueprint.md` + 1 design skill — rejected because context grows heavy and separation between UI, domain, and security concerns blurs over time.
- **Opsi C (Selected by User):** Modular Pro Blueprint (**Opsi A**) **plus** installing verified external GitHub skills (`impeccable`, `shadcn`, `next.js`) directly into `.agents/skills/` and initializing Git + `.gitignore`.

---

## 5. Locked Product & Technical Decisions (Villa Pondok Rummi)

### 5.1 Core Property & Business Model
- **Single Whole-Villa Unit:** Villa Pondok Rummi is rented exclusively as one complete property per night. One active booking blocks the entire villa for its check-in → check-out date range (`[check_in, check_out)` half-open interval, so check-out day of Guest A can be check-in day of Guest B).
- **100% Dynamic Villa Content:** Name, tagline, description, address/location link, check-in/check-out hours, max guest capacity, bedroom/bathroom counts, facilities list (including optional pool toggle/item), photo gallery (ordered with cover image & room category), bank account details, WhatsApp admin number, and booking/cancellation policies are all stored in Supabase and editable in Admin Settings — initialized with realistic Bahasa Indonesia seed data.

### 5.2 Pricing, Discounts, Extra Charges & Down Payment (DP)
- **Rates:** `weekday_price` and `weekend_price` configured in `villa_settings`.
  - *Builder Call:* Default weekend nights are **Jumat & Sabtu** (Friday night & Saturday night stay — standard Indonesian villa convention), configurable via `weekend_nights` integer array (`[5, 6]` where `0=Min..6=Sab`).
- **Peak / Special Date Overrides:** `special_rates` table maps specific dates (`date PRIMARY KEY`) to custom nightly price + label (e.g., `"Libur Lebaran"`), overriding weekday/weekend rates for that night.
- **Down Payment (DP):** Configurable percentage (`dp_percentage`, default `50%` in seed, editable `10–100%` in Admin Settings).
- **Negotiated Discounts & Extra Charges (Admin-controlled):**
  - Admin can apply `discount_amount` (`>= 0`, `<= subtotal_amount`) + `discount_reason` on manual bookings or active bookings.
  - Admin can add `extra_charge_amount` (`>= 0`) + `extra_charge_note` (e.g., *extra bed*, *late check-out*) to an active booking.
- **Immutable Booking Financial Snapshot:** Every booking stores:
  - `nights_count`, `price_breakdown` (JSONB array per night `{ date, rate_type, price }`)
  - `subtotal_amount` (sum of `price_breakdown`)
  - `discount_amount` (default `0`), `extra_charge_amount` (default `0`)
  - `total_amount` = `subtotal_amount - discount_amount + extra_charge_amount`
  - `dp_percentage_snapshot`, `dp_amount` = `ROUND((subtotal_amount - discount_amount) * dp_percentage_snapshot / 100.0)`
  - Later Admin edits to `villa_settings` or `special_rates` never retroactively alter existing bookings (only explicit Admin reschedule or discount/extra-charge edit updates that specific booking).

### 5.3 Booking Lifecycle, Temporary Hold, In-Place Rescheduling & Zero Double-Booking
- **Statuses (`booking_status` enum):**
  1. `awaiting_payment` (*Menunggu Pembayaran*) — initial state when guest submits booking form; locks dates until `hold_expires_at` (default `created_at + hold_hours`, where `hold_hours` defaults to `24`, configurable in `villa_settings`).
  2. `awaiting_confirmation` (*Menunggu Konfirmasi*) — guest uploads transfer proof; `hold_expires_at` is set to `NULL` (paused) so the booking does **not** auto-expire while waiting for Admin review.
  3. `confirmed` (*Dikonfirmasi*) — Admin verifies DP/full payment (or manually confirms VIP/cash-on-arrival).
  4. `completed` (*Selesai*) — Guest stay has concluded (Admin marks completed).
  5. `cancelled` (*Dibatalkan*) — Cancelled by Admin (with optional reason); releases dates immediately.
  6. `expired` (*Kedaluwarsa*) — Hold window elapsed in `awaiting_payment` without proof upload or Admin confirmation; releases dates immediately.
- **Booking–Payment Transitions (Builder Call):**
  - **Guest Proof Upload:** On `/cek-pesanan`, guest selects payment type (`dp` or `pelunasan`, pre-selected automatically based on whether DP is already met), enters optional claimed transfer nominal & sender/bank note, and uploads receipt file -> creates a `payments` row in `pending_verification` and transitions `awaiting_payment` -> `awaiting_confirmation` (clearing `hold_expires_at`).
  - **Admin Verification -> Auto-Confirm:** During verification, Admin inspects the receipt (via Signed URL), confirms or adjusts the actual `amount` and `payment_method`, and clicks verify. Inside an atomic RPC (`verify_payment`), once cumulative verified `net_paid_amount >= dp_amount` on an `awaiting_payment` or `awaiting_confirmation` booking, the booking automatically transitions to `confirmed` (UI labels the action clearly *"Verifikasi & Konfirmasi Booking"*). Admin also retains an explicit manual **"Konfirmasi Manual"** button for trusted cash-on-arrival/VIP bookings.
  - **Admin Proof Rejection -> Hold Reset:** If Admin rejects a `pending_verification` payment (with rejection note) on an `awaiting_confirmation` booking and no other pending payment exists, the booking atomically reverts to `awaiting_payment` with a fresh `hold_expires_at = now() + (villa_settings.hold_hours || ' hours')::interval` so genuine guests have fair time to re-upload a clearer receipt while unreplaced/fake proofs eventually auto-expire and free the villa.
- **In-Place Admin Rescheduling:**
  - Atomic RPC `reschedule_booking(p_booking_id, p_new_check_in, p_new_check_out, p_recalculate_price, p_reason)` runs under `pg_advisory_xact_lock`, expires stale holds, checks `bookings` date overlap excluding `p_booking_id`, and checks `blocked_dates` overlap.
  - Recalculates `nights_count`, `price_breakdown`, `subtotal_amount`, `total_amount`, and `dp_amount` (unless Admin keeps custom agreed rate). If prior verified `net_paid_amount` exceeds the new `total_amount`, the system surfaces `overpaid_amount` clearly so Admin can record a `refund` row.
- **Blocked Dates (`blocked_dates` table):** Admin can block arbitrary date ranges (maintenance, owner personal use, renovations) with a reason; blocked dates prevent new guest bookings and show as unavailable on the public calendar.
- **Anti Double-Booking Guarantee (Database-Level):**
  - Enable `btree_gist` extension.
  - `bookings` table stores generated column `stay_range daterange GENERATED ALWAYS AS (daterange(check_in, check_out, '[)')) STORED`.
  - Partial exclusion constraint:
    ```sql
    EXCLUDE USING gist (stay_range WITH &&)
    WHERE (status IN ('awaiting_payment', 'awaiting_confirmation', 'confirmed'))
    ```
  - **Two-layer Hold Expiry:**
    1. *Lazy release (zero-delay):* Atomic DB functions (`create_guest_booking`, `reschedule_booking`, `get_public_availability`) first expire stale rows (`UPDATE bookings SET status = 'expired' WHERE status = 'awaiting_payment' AND hold_expires_at <= now()`) under `pg_advisory_xact_lock` before checking overlap or inserting.
    2. *Scheduled cleanup:* Supabase `pg_cron` job runs every 15 minutes to mark stale `awaiting_payment` rows as `expired` and prune old `rate_limit_events` rows so Admin KPIs stay fresh even during low traffic.

### 5.4 Guest Access, Payment Proof, Anti-Abuse & Security Model
- **No Guest Accounts:** Guests fill the booking form directly (Nama Lengkap, Nomor WhatsApp, Email opsional, Tanggal Check-in/Check-out, Jumlah Tamu, Catatan/Permintaan Khusus).
- **Booking Code & Lookup:** System generates a unique non-sequential code `VPR-YYMM-XXXX` (4 uppercase alphanumeric chars excluding ambiguous `0, O, 1, I`) and normalizes WhatsApp numbers to `628...` E.164-without-plus format.
- **Guest Status & Proof Upload Flow:**
  - Dedicated `/cek-pesanan` page (also reachable right after booking with prefilled receipt confirmation).
  - Guest enters `Kode Booking` + `Nomor WhatsApp` -> verified server-side via Next.js Server Action using server-only Supabase client (never exposing `bookings` or `customers` to `anon` via PostgREST!).
  - Returns only safe booking summary, payment instructions, payment history summary, and status timeline. Invalid pair returns a uniform error message to prevent booking code enumeration.
  - Guest can upload transfer proof image/PDF (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`, max 5 MB) via Server Action when status is `awaiting_payment`, `awaiting_confirmation`, or `confirmed` (for final balance/pelunasan proof).
  - Files go into a **private** Supabase Storage bucket `payment-proofs` at path `<booking_id>/<timestamp>-<uuid>.<ext>`. Viewed by Guest (after code+WA verification) and Admin exclusively through short-lived **Signed URLs** (5–15 minutes).
- **Anti-Abuse & Denial-of-Inventory Defense (Zero External Services):**
  - Hidden honeypot field on public booking form (silent reject if filled).
  - Salted SHA-256 IP hash (`requester_ip_hash`, salted with server env `RATE_LIMIT_SALT` — raw IPs are never stored).
  - **Active unpaid hold cap** enforced atomically in `create_guest_booking` (after lazy expiry): maximum **1 concurrent active `awaiting_payment` booking** per normalized `whatsapp_number` AND maximum **1 concurrent active `awaiting_payment` booking** per `requester_ip_hash`.
  - **Postgres-backed sliding-window rate limits (`rate_limit_events`):**
    - `create_guest_booking`: max 5 requests / 15 minutes per IP hash.
    - `lookup_guest_booking`: max 15 requests / 15 minutes per IP hash.
    - `upload_payment_proof`: max 5 uploads total per booking + max 5 requests / 15 minutes per IP hash.
- **Customer CRM Auto-Upsert:** Each booking links to a `customers` row keyed by normalized `whatsapp_number` (upserting latest name/email/address if provided, while keeping per-booking guest snapshot on `bookings` so history stays accurate). Admin can edit customer address, internal notes, and view full booking history.

### 5.5 Admin System (Single Role) & Financial Accounting Rules
- **Auth:** Closed `/admin/login` using Supabase Auth (`@supabase/ssr` with `getUser()` / `getClaims()` server-side verification — never trusting `getSession()` alone). Public signup disabled in Supabase Auth.
- **Authorization:** `public.admin_users (user_id uuid PRIMARY KEY REFERENCES auth.users(id))` + `private.is_admin()` helper (`SECURITY DEFINER`, `SET search_path = ''`, in unexposed `private` schema). All admin table RLS policies use `TO authenticated` + `USING (private.is_admin())` + `WITH CHECK (private.is_admin())`.
- **Financial Accounting & Report Attribution Rules (Builder Call):**
  - `payments.amount` is strictly positive (`CHECK (amount > 0)`); cash sign is determined by `payment_type`:
    - Inflows (`+amount`): `dp`, `pelunasan`, `tambahan`
    - Outflows (`-amount`): `refund`
  - Derived booking balances:
    - `net_paid_amount` = `SUM(verified inflows) - SUM(verified refunds)`
    - `remaining_amount` = `GREATEST(0, total_amount - net_paid_amount)`
    - `overpaid_amount` = `GREATEST(0, net_paid_amount - total_amount)`
    - Payment badge: `Belum Bayar` (`= 0`), `Sebagian (< DP)` (`0 < net < dp_amount`), `DP Masuk` (`dp_amount <= net < total_amount`), `Lunas` (`net >= total_amount`), plus `Perlu Refund` indicator when `overpaid_amount > 0`.
  - Report period `[period_start, period_end]` attribution:
    - **Pendapatan Kas Diterima (Verified Cash Received):** verified inflows minus verified refunds where `payment_date` falls in `[period_start, period_end]` (cash basis — accurately retains forfeited unrefunded DP on cancelled bookings while subtracting refunds on the date refunded).
    - **Jumlah Pemesanan & Nilai Pemesanan (Gross Booking Value):** `confirmed` + `completed` bookings whose `check_in` falls in `[period_start, period_end]` (excludes `cancelled` and `expired`).
    - **Tingkat Okupansi (Occupancy Rate):** exact occupied nights from `confirmed` + `completed` bookings intersecting `[period_start, period_end]` divided by total nights in the period (handles cross-month/cross-year stays cleanly).
    - **Sisa Piutang (Outstanding Balance):** sum of `remaining_amount` across active `confirmed` + `completed` bookings.
- **7 Admin Modules:**
  1. **Dashboard Overview:** KPI cards (Total Pemesanan, Booking Hari Ini / Check-in Hari Ini, Reservasi Mendatang, Booking Belum Lunas / Menunggu Verifikasi, Pendapatan Bulan Ini & Total), action queue (bukti transfer menunggu verifikasi), quick upcoming schedule.
  2. **Manajemen Pemesanan:** Search by guest name / booking code / WA, filter by status & date range, detail drawer/page, status transitions (Konfirmasi, Tandai Selesai, Batalkan dengan alasan), **in-place reschedule**, **diskon & biaya tambahan**, manual walk-in/WA booking creation, 1-click WhatsApp customer buttons.
  3. **Manajemen Jadwal Villa:** Interactive monthly calendar displaying available dates, active bookings (color-coded by status with guest name tooltip/drawer), blocked dates, and peak-season special rates; quick action to add/remove `blocked_dates` and `special_rates`.
  4. **Manajemen Data Pelanggan:** Directory of guests (nama, WA, email, alamat, catatan internal, total booking, total belanja) + detail view of booking history + edit profile/notes.
  5. **Manajemen Pembayaran:** Ledger of all payments (`payments` table: tipe `dp` / `pelunasan` / `tambahan` / `refund`, nominal, metode pembayaran e.g. Transfer BCA/BRI/Mandiri/QRIS/Tunai, tanggal bayar, status `pending_verification` / `verified` / `rejected`, bukti transfer preview via signed URL, catatan). Automatically derives booking `net_paid_amount`, `remaining_amount`, `overpaid_amount`, and payment badge.
  6. **Laporan Pemesanan & Pendapatan:** Filter Harian, Bulanan, Tahunan, atau Rentang Kustom. Shows booking count, nights occupied & occupancy rate, gross booking value, verified cash received, outstanding balance, and breakdown table. Supports **Cetak / PDF** (clean `@media print` report view) and **Ekspor Excel (`.xlsx`)** via `exceljs` + fallback CSV.
  7. **Pengaturan Informasi Villa:** Tabbed settings editor for: Identitas & Deskripsi, Tarif & Kebijakan (weekday/weekend, weekend nights, DP %, batas hold jam, jam check-in/out, kebijakan pembatalan), Fasilitas (CRUD + urutkan), Galeri Foto (upload ke bucket publik `villa-gallery`, set cover, kategori ruangan, reorder, delete), dan Rekening & Kontak WhatsApp.

### 5.6 Click-to-WhatsApp (`wa.me`)
- Zero-cost dynamic link builder (`lib/whatsapp.ts`):
  - **Customer -> Admin:** Send booking confirmation with Booking Code, dates, guest count, total/DP amount, and direct status page link.
  - **Admin -> Customer:** 1-click contextual templates based on status (Pengingat Pembayaran DP, Konfirmasi Booking Diterima, Pengingat Check-in H-1, Pemberitahuan Pembatalan).

### 5.7 Visual Identity: Warm Tropical Minimalist (Linen & Earth)
- **Customer Experience:** Editorial hospitality aesthetic — photography leads, generous negative space, crisp hairline borders, calm earthy warmth.
  - Canvas background: Warm Linen `#FAF8F4`
  - Secondary surface: Warm Sand `#F2EDE4`
  - Elevated card: Pure Soft White `#FFFFFF` with `1px solid #E5DDD0` hairline (no heavy drop shadows)
  - Primary Ink: Warm Charcoal `#1F1D1A`; Secondary Ink: Warm Stone `#635D54`
  - Primary Brand Accent: Deep Olive Forest `#3A4D39` (hover `#2C3B2B`, text on primary `#FAF8F4`)
  - Secondary Warm Accent: Muted Terracotta `#A05A3C` (sparingly for subtle highlights / peak dates / key accents)
  - Semantic Statuses (muted earthy variants, never harsh neon): Sage Confirmed, Ochre Pending, Terracotta/Clay Cancelled, Warm Slate Completed/Expired.
  - Typography: Editorial serif (`Cormorant Garamond` or `Instrument Serif`) for hero & section display titles on Customer pages ONLY; clean geometric/humanist sans (`Plus Jakarta Sans`) for all UI controls, body text, forms, and the entire Admin panel (`font-variant-numeric: tabular-nums` on every Rupiah amount, count, and date).
- **Admin Experience:** Quiet Operational Clarity — shares the exact Linen/Stone/Olive neutral DNA (warm light theme, high contrast, dense-but-breathable tables, zero visual clutter, mobile-responsive collapsible sidebar/sheet for owners checking on phones).
- **Strict Anti-AI-Slop Rules:**
  - Zero purple/indigo/blue-cyan gradients or glowing neon accents.
  - Zero glassmorphism (`backdrop-blur` frosted cards over noisy images) except minimal sticky header backdrop if needed.
  - Zero floating decorative gradient blobs, unnecessary 3D tilt effects, or gratuitous bounce/pulse animations.
  - Zero SaaS hero pill badges (`"✨ #1 Best Villa"`, `"AI-Powered"`, fake stat counters `"10,000+ Happy Guests"`).
  - Zero stock-looking icon-in-colored-circle grid cards everywhere — use clean typography, hairline dividers, and restrained monochrome 1.5px stroke icons (`lucide-react`).

---

## 6. Exact Workspace Deliverable Structure

```text
c:\Projects\Villa\
├── AGENTS.md                                  # Concise root constitution (< 8 KB, always-on)
├── README.md                                  # Project overview & how to prompt with this setup
├── .gitignore                                 # Next.js, Node, Supabase, env, OS ignores
├── docs/
│   ├── 01-prd.md                              # Complete Customer + Admin PRD & acceptance criteria
│   ├── 02-architecture.md                     # Next.js App Router, Server Actions, Auth, Caching, Export
│   ├── 03-database-schema.md                  # Full SQL DDL blueprint, anti-double-booking, RLS, Storage, Seed
│   ├── 04-design-system.md                    # Warm Tropical Minimalist tokens, layout blueprints, Anti-AI-Slop rules
│   ├── 05-implementation-roadmap.md           # Phased build plan (Phase 0–7) + ready-to-use prompt templates
│   └── superpowers/specs/
│       └── 2026-11-27-villa-pondok-rummi-agent-setup-design.md
└── .agents/
    └── skills/
        ├── villa-design-system/SKILL.md       # Custom project UI/UX anti-AI-slop enforcement skill
        ├── villa-booking-domain/SKILL.md      # Custom project booking, pricing, hold, WA domain skill
        ├── supabase-security-rls/SKILL.md     # Custom project Supabase RLS, guest-lookup & storage guard skill
        ├── impeccable/ (or sub-skills)        # Installed from github.com/pbakaus/impeccable
        ├── shadcn/                            # Installed from github.com/shadcn-ui/ui
        └── <compatible next.js skills>/       # Compatible skills from github.com/vercel/next.js (excluding cacheComponents-only skills)
```

---

## 7. Builder Calls & Open Items Left to Future Implementation Phases

### Sensible Builder Calls (Reviewable by User)
1. **Single `AGENTS.md` (no duplicate `GEMINI.md`):** Antigravity loads `AGENTS.md` automatically; keeping one root file preserves context budget and works across all coding agents.
2. **Classic Next.js App Router Caching + Selective `vercel/next.js` Skills:** Standardize on `revalidateTag`/`revalidatePath` + dynamic `@supabase/ssr` routes (without opt-in `cacheComponents: true`), and install only compatible `vercel/next.js` skills (skipping `next-cache-components-*` / `next-partial-prefetching-optimizer` so installed skills never contradict `docs/02-architecture.md`).
3. **Booking–Payment Verification & Rejection Policy:** Guest proof upload creates a `pending_verification` payment row and pauses `hold_expires_at`; verifying payments that bring `net_paid_amount >= dp_amount` auto-transitions `awaiting_payment`/`awaiting_confirmation` -> `confirmed` (with manual override available); rejecting the only pending proof reverts `awaiting_confirmation` -> `awaiting_payment` with a refreshed `hold_expires_at` window so fake/unreplaced proofs eventually auto-expire.
4. **Accounting & Reporting Basis:** `payments.amount > 0` with type-derived signs (`refund` subtracts); Cash Received attributed by `payment_date` (retaining forfeited unrefunded DP on cancelled bookings); Booking Count & Gross Value attributed by `check_in` (`confirmed` + `completed`); Occupancy Rate computed by exact occupied nights intersecting the period.
5. **Default Seed Policies:** Weekend nights = Jumat & Sabtu (`[5, 6]`), DP `50%`, hold expiry `24 jam`, timezone `Asia/Jakarta` (WIB), Check-in `14:00`, Check-out `12:00` — all editable in `villa_settings`.
6. **Excel Export Library & Private Storage:** Use `exceljs` for `.xlsx` export (avoids legacy `xlsx` CVEs), and store payment proofs in a private `payment-proofs` bucket served exclusively via short-lived Signed URLs.
7. **External GitHub Skill Placement:** Install via `npx skills add` targeting `.agents/skills/` (or non-interactive shallow clone extraction into `.agents/skills/` if CLI prompts interactively, verifying every installed skill has valid `SKILL.md` frontmatter discoverable by Antigravity).

### Left to Implementation Phases (Phase 0+)
- Exact Next.js version pinning (`create-next-app@latest` at Phase 0), Tailwind v4 CSS file structure, and `shadcn/ui` component generation.
- Creating actual Supabase migration SQL files via `supabase migration new` once Supabase CLI is initialized in Phase 1.
- Real Villa Pondok Rummi photographs, logo file, bank account number, and WhatsApp number (entered via Admin Settings or updated in seed SQL).
