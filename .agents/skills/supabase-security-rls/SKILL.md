---
name: supabase-security-rls
description: Use when authoring Supabase SQL migrations, RLS policies, Postgres RPC grants, Storage bucket policies, Next.js admin auth guards, or guest lookup and proof-upload Server Actions in Villa Pondok Rummi.
---

# Villa Pondok Rummi — Supabase Security & RLS Guard

Prevent PII leaks, broken RLS policies, Storage misconfigurations, and auth bypasses. **Violating the letter of these rules is violating the spirit of security.**

Read `docs/02-architecture.md` and `docs/03-database-schema.md` before writing SQL or auth code. Pair with installed skills `supabase` and `supabase-postgres-best-practices`.

## 1. Exact Security Schema Contract (Zero Invented Columns)

- `public.admin_users(user_id uuid PRIMARY KEY REFERENCES auth.users(id), full_name text, created_at timestamptz)` — Single Role Admin (**NO** `is_active` or `role` column).
- `public.customers(..., whatsapp_number text UNIQUE, ...)` and `public.bookings(..., guest_whatsapp text, nights_count int, ...)` (**NO** `whatsapp_normalized`, `nights`, or stored `paid_amount` column).
- `public.payments(..., payment_type, status, amount, payment_date, proof_path, ...)` (`payment_type` is `'dp' | 'pelunasan' | 'tambahan' | 'refund'` — guest uploads allow `'dp' | 'pelunasan'` only; `status` is `'pending_verification' | 'verified' | 'rejected'`; **NO** `proof_storage_path`, `'pending'`, or `'full'`). When computing `remaining_amount`, subtract verified `refund` rows per `villa-booking-domain`.
- `public.rate_limit_events(id, action_key text, actor_hash text, created_at timestamptz)` (**NO** `action` or `key_hash`).

## 2. Mandatory PostgreSQL RLS & Grant Rules

1. **Non-Exposed Admin Helper:** Define `private.is_admin()` inside schema `private` (`SECURITY DEFINER`, `SET search_path = ''`, checking `EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = (SELECT auth.uid()))`). Grant `USAGE` on `private` and `EXECUTE` on `private.is_admin()` to `authenticated, service_role` (revoke from `PUBLIC`).
2. **Zero `anon` Access to Sensitive Tables:** Enable RLS on all 10 tables. **ZERO** `anon` policies on `bookings`, `customers`, `payments`, `blocked_dates`, `admin_users`, `rate_limit_events` (and `REVOKE ALL ... FROM anon`). Public availability reads go strictly through `public.get_public_availability(p_from, p_to)` (dates + `'booked'|'blocked'` only — zero PII/internal notes).
3. **Modern Policy Syntax Only:**
   - Use `TO authenticated` + `(SELECT private.is_admin())` — **NEVER** `auth.role()`, **NEVER** `user_metadata` JWT claims, **NEVER** bare `TO authenticated USING (true)`.
   - Every `UPDATE` policy MUST have a matching `SELECT` policy AND both `USING (...)` and `WITH CHECK (...)`.
   - `admin_users`: `FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()))` only; no client INSERT/UPDATE/DELETE.
   - `rate_limit_events`: RLS enabled with **zero** policies (accessed strictly via `service_role` / `SECURITY DEFINER` RPCs).
4. **Lock Down `SECURITY DEFINER` RPCs:**
   - Guest mutating RPCs (`create_guest_booking`, `record_guest_payment_proof`): `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;` so `anon` cannot call PostgREST directly and bypass Next.js honeypot/IP-hashing/magic-byte checks.
   - Admin RPCs (`create_admin_booking`, `reschedule_booking`, `verify_payment`, `reject_payment`, `get_financial_report`): `REVOKE ALL FROM PUBLIC, anon; GRANT EXECUTE TO authenticated;` and check `IF NOT private.is_admin() THEN RAISE EXCEPTION 'Unauthorized'; END IF;`.

## 3. Private Storage & Guest `/cek-pesanan` Rules

- **Bucket `payment-proofs` (`public = false`, 5 MB limit, `image/jpeg`, `image/png`, `image/webp`, `application/pdf`):**
  - ZERO `anon` policies on `storage.objects`.
  - Admin policies MUST cover `SELECT`, `INSERT`, **`UPDATE`**, and `DELETE` (`bucket_id = 'payment-proofs' AND (SELECT private.is_admin())` — upsert fails silently without `SELECT + INSERT + UPDATE`). Apply the same complete 4 policies to Admin writes on `villa-gallery`.
- **Guest Lookup & Proof Upload Server Actions (`src/lib/supabase/admin.ts` with `import "server-only"`):**
  - Rate limits (`rate_limit_events` using `action_key`, `actor_hash`): `lookup_guest_booking` max **15 / 15 min**; `upload_payment_proof` max **5 / 15 min** per IP hash + max **5 uploads total per booking**.
  - Uniform Indonesian error message on invalid `(booking_code, guest_whatsapp)` pair (anti-enumeration).
  - Validate file size (`<= 5 MB`), extension, MIME, and **magic bytes**; store at `${booking.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`.
  - Upload ONLY when booking status is `awaiting_payment`, `awaiting_confirmation`, or `confirmed` (with `remaining_amount > 0`).
  - **MUST** invoke atomic RPC `record_guest_payment_proof` (NEVER bare `.from("payments").insert()`), so `awaiting_payment` -> `awaiting_confirmation` and `hold_expires_at = NULL` execute atomically. Remove orphan Storage file if RPC fails.
  - Serve proof previews exclusively via short-lived **Signed URLs** (5–15 min).

## 4. Defense-in-Depth Next.js Admin Auth

- Client separation: `browser.ts` (`NEXT_PUBLIC_*`), `server.ts` (`@supabase/ssr` `cookies()` — used by ALL `/admin/*` queries/actions so RLS stays active), `admin.ts` (`import "server-only"` + `SUPABASE_SECRET_KEY` — ONLY for validated guest Server Actions).
- `proxy.ts`/`middleware.ts` matcher MUST cover **both** `["/admin/:path*", "/api/admin/:path*"]` (excluding `/admin/login` from redirect loop) and verify `supabase.auth.getUser()` (NEVER `getSession()` alone) + `admin_users`.
- `requireAdmin()` MUST re-verify `getUser()` + `admin_users` inside `src/app/(admin)/admin/(protected)/layout.tsx`, EVERY Admin Server Action, and EVERY `/api/admin/*` Route Handler.

**Red Flags — STOP and fix immediately:** `auth.role()`, `user_metadata`, `admin_users.is_active`, `whatsapp_normalized`, `proof_storage_path`, bare `payments.insert()` on proof upload, public `payment-proofs`, missing `UPDATE` storage policy, missing `/api/admin/:path*` matcher, or importing `admin.ts` in `/admin/*` or Client Components.
