---
name: villa-booking-domain
description: Use when implementing or modifying Villa Pondok Rummi availability checks, pricing calculations, guest or admin booking creation, 24-hour hold expiry, payment verification or rejection, in-place rescheduling, discounts or extra charges, financial reports, or WhatsApp links.
---

# Villa Pondok Rummi — Booking & Finance Domain Rules

Enforce exact canonical enums, column names, atomic RPCs, and financial accounting rules for a **single whole-villa unit** (`[check_in, check_out)` half-open interval, timezone `Asia/Jakarta`).

Read `docs/01-prd.md` and `docs/03-database-schema.md` for full specs before writing logic. **REQUIRED SUB-SKILL:** Use `supabase-security-rls` for RLS, RPC grants, and admin auth (`admin_users.user_id`).

## 1. Canonical Names (Zero Guessing — Never Invent Aliases)

| Domain Concept | Exact Canonical Values / Columns | Forbidden Drift |
| :--- | :--- | :--- |
| `booking_status` | `awaiting_payment`, `awaiting_confirmation`, `confirmed`, `completed`, `cancelled`, `expired` | ~~`pending_payment`~~, ~~`dp_paid`~~, ~~`paid`~~, ~~`checked_in`~~ |
| `payment_type` | `dp`, `pelunasan`, `tambahan`, `refund` | ~~`installment`~~, ~~`full`~~, ~~`extra_charge`~~ |
| `payment_status` | `pending_verification`, `verified`, `rejected` | ~~`pending`~~ |
| `bookings` money cols | `nights_count`, `price_breakdown`, `subtotal_amount`, `discount_amount`, `discount_reason`, `extra_charge_amount`, `extra_charge_note`, `total_amount` (GENERATED), `dp_percentage_snapshot`, `dp_amount` | ~~`base_room_total`~~, ~~`extra_bed_total`~~, ~~`paid_amount`~~, ~~`nights`~~ |
| `payments` cols | `id`, `booking_id`, `payment_type`, `status`, `amount` (`> 0`), `payment_method`, `payment_date`, `proof_path`, `sender_note`, `rejection_reason`, `verified_by`, `verified_at` | ~~`type`~~, ~~`paid_at`~~, ~~`proof_storage_path`~~ |
| Routes | `/booking`, `/cek-pesanan`, `/admin/pemesanan`, `/admin/jadwal`, `/admin/pelanggan`, `/admin/pembayaran`, `/admin/laporan`, `/admin/pengaturan` | ~~`/ketersediaan`~~, ~~`/admin/bookings`~~, ~~`/admin/reports`~~ |
| `ActionResult<T>` | `{ ok: true, data }` or `{ ok: false, code, message, fieldErrors? }` | Bare `{ ok: false, error }` |

## 2. Atomic Workflows (Never Reimplement in App-Layer Non-Atomic Queries)

0. **Public Availability (`get_public_availability(p_from, p_to)` RPC):** Lazily expires stale holds and returns unavailable dates (`'booked' | 'blocked'`) with zero guest PII.
1. **Guest Booking (`createGuestBookingAction` -> RPC `create_guest_booking`) & Admin Manual Booking (`create_admin_booking`):**
   - Public form collects ONLY: `checkIn`, `checkOut`, `fullName`, `whatsapp` (normalized to `628...`), optional `email`, `guestCount`, optional `specialRequests`, policy checkbox, and hidden **honeypot** field. **No** guest `extraBedCount` or `paymentScheme` selector (extra charges/discounts are Admin-only via `create_admin_booking` or Admin booking edit).
   - Server hashes client IP with `RATE_LIMIT_SALT` (`requester_ip_hash`), never storing raw IP.
   - RPC runs under `pg_advisory_xact_lock(72301)`, executes `private.expire_stale_holds()`, enforces sliding-window rate limit (5/15m) + **max 1 concurrent `awaiting_payment` hold per `guest_whatsapp` AND per `requester_ip_hash`**, reads `villa_settings.hold_hours`/`dp_percentage`/`weekday_price`/`weekend_price`/`weekend_nights` + `special_rates` in DB (never pass `p_hold_hours` or prices from client), checks `blocked_dates` & GiST overlap, upserts `customers`, generates `VPR-YYMM-XXXX`.
2. **Proof Upload (`record_guest_payment_proof` RPC):**
   - Inserts `payments` (`status = 'pending_verification'`) and atomically transitions `awaiting_payment` -> `awaiting_confirmation` with `hold_expires_at = NULL` (pauses expiry during Admin review).
3. **Verify Payment (`verify_payment` RPC):**
   - Sets `payments.status = 'verified'`; if booking is `awaiting_payment` or `awaiting_confirmation` and `net_paid_amount >= dp_amount`, auto-transitions booking to `confirmed` (`confirmed_at = now()`, `hold_expires_at = NULL`).
4. **Reject Payment (`reject_payment` RPC):**
   - Sets `payments.status = 'rejected'` with mandatory `rejection_reason`. If booking is `awaiting_confirmation` and no other `pending_verification` payment exists, reverts booking to `awaiting_payment` with fresh `hold_expires_at = now() + (villa_settings.hold_hours || ' hours')::interval` (prevents permanently stuck dates while letting real guests re-upload). Never transition to non-existent `dp_paid`.
5. **In-Place Reschedule (`reschedule_booking` RPC):**
   - Advisory lock + lazy expiry -> checks overlap excluding `p_booking_id` and `blocked_dates` -> recalculates `subtotal_amount`/`total_amount`/`dp_amount` when requested -> surfaces `overpaid_amount = GREATEST(0, net_paid_amount - total_amount)`.

## 3. Financial Math & Reporting Contract

- `total_amount = subtotal_amount - discount_amount + extra_charge_amount` (DB generated column).
- `dp_amount = ROUND((subtotal_amount - discount_amount) * dp_percentage_snapshot / 100.0)`.
- `net_paid_amount = SUM(verified dp/pelunasan/tambahan) - SUM(verified refund)` (all `payments.amount > 0`).
- Active booking: `remaining_amount = GREATEST(0, total_amount - net_paid_amount)`, `overpaid_amount = GREATEST(0, net_paid_amount - total_amount)`. Closed (`cancelled`/`expired`): `remaining_amount = 0`.
- **Reports (`get_financial_report(p_start, p_end)`):**
  - `verified_cash_received`: verified inflows minus refunds by `payment_date` in `[p_start, p_end]` (cash basis — retains forfeited unrefunded DP on cancelled bookings).
  - `booking_count` & `gross_booking_value`: `confirmed` + `completed` bookings by `check_in` in `[p_start, p_end]` (excludes `cancelled`/`expired`).
  - `occupancy_rate`: exact occupied nights (`confirmed` + `completed`) intersecting `[p_start, p_end]` divided by total period nights.
  - `outstanding_balance`: sum of `remaining_amount` on `confirmed` + `completed` bookings in period.
- **Click-to-WhatsApp (`src/lib/whatsapp.ts`):** Pure `https://wa.me/{628...}?text={encoded}` links using Bahasa Indonesia templates in `docs/01-prd.md`.

**Red Flags — STOP and fix immediately:** using `pending_payment`/`dp_paid`/`pending`/`installment`, passing `hold_hours` or prices from client, bare `.insert()` on `bookings`/`payments` without atomic RPC, omitting honeypot or 1-active-hold cap, or computing monthly reports in JS without intersected-night occupancy.
