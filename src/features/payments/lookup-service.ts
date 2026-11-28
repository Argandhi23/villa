import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getTodayJakartaIso } from "@/lib/format";
import { calculateBookingPaymentSummary } from "@/lib/pricing";
import { MAX_PROOF_UPLOADS_PER_BOOKING } from "@/lib/security";
import type { Database } from "@/types/database";
import type { NightlyPriceBreakdownItem } from "@/types/action";
import { evaluateGuestProofEligibility } from "@/features/payments/schemas";
import { createSignedProofUrlMap } from "@/features/payments/signed-url";
import type {
  GuestOrderDetail,
  GuestPaymentItem,
} from "@/features/payments/types";

const breakdownItemSchema = z.object({
  date: z.string(),
  rate_type: z.enum(["weekday", "weekend", "special"]),
  label: z.string(),
  price: z.coerce.number(),
});

function parsePriceBreakdown(raw: unknown): NightlyPriceBreakdownItem[] {
  const parsed = z.array(breakdownItemSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/**
 * Menjalankan lazy expiry secara atomik di database melalui RPC
 * `get_public_availability` (yang mengeksekusi `pg_advisory_xact_lock(72301)` +
 * `private.expire_stale_holds()` bila terdapat hold kedaluwarsa).
 */
export async function triggerLazyHoldExpiry(
  supabase: SupabaseClient<Database>
): Promise<void> {
  const todayIso = getTodayJakartaIso();
  await supabase.rpc("get_public_availability", {
    p_from: todayIso,
    p_to: todayIso,
  });
}

/**
 * Memuat detail lengkap pesanan tamu setelah verifikasi pasangan
 * `(booking_code, normalized_whatsapp)` menggunakan server-only admin client.
 * - Tidak pernah mengembalikan kolom internal Admin (`admin_notes`, `requester_ip_hash`, `verified_by`).
 * - Menghasilkan Signed URL berdurasi 10 menit untuk setiap bukti transfer.
 */
export async function fetchVerifiedGuestOrderDetail(
  supabase: SupabaseClient<Database>,
  bookingCode: string,
  normalizedWhatsapp: string
): Promise<GuestOrderDetail | null> {
  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select(
      "id, booking_code, guest_name, guest_whatsapp, guest_email, check_in, check_out, nights_count, guest_count, special_requests, status, hold_expires_at, price_breakdown, subtotal_amount, discount_amount, discount_reason, extra_charge_amount, extra_charge_note, total_amount, dp_percentage_snapshot, dp_amount, cancellation_reason, confirmed_at, completed_at, cancelled_at, created_at"
    )
    .eq("booking_code", bookingCode)
    .eq("guest_whatsapp", normalizedWhatsapp)
    .maybeSingle();

  if (bookingError) {
    throw new Error(`Gagal memuat data pesanan: ${bookingError.message}`);
  }

  if (!booking) {
    return null;
  }

  const [paymentsRes, settingsRes] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, payment_type, status, amount, payment_method, payment_date, proof_path, sender_note, rejection_reason, verified_at, created_at"
      )
      .eq("booking_id", booking.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("villa_settings")
      .select(
        "name, address, maps_url, check_in_time, check_out_time, timezone, bank_name, bank_account_number, bank_account_holder, payment_notes, whatsapp_number"
      )
      .eq("id", 1)
      .single(),
  ]);

  if (paymentsRes.error) {
    throw new Error(`Gagal memuat riwayat pembayaran: ${paymentsRes.error.message}`);
  }

  if (settingsRes.error || !settingsRes.data) {
    throw new Error("Pengaturan Villa Pondok Rummi belum tersedia.");
  }

  const rawPayments = paymentsRes.data ?? [];
  const proofPaths = rawPayments
    .map((p) => p.proof_path)
    .filter((p): p is string => typeof p === "string" && p.trim().length > 0);

  const signedUrlMap = await createSignedProofUrlMap(supabase, proofPaths);

  const payments: GuestPaymentItem[] = rawPayments.map((row) => {
    const cleanPath = row.proof_path?.trim() ?? "";
    const hasProof = cleanPath.length > 0;
    return {
      id: row.id,
      payment_type: row.payment_type,
      status: row.status,
      amount: Number(row.amount),
      payment_method: row.payment_method,
      payment_date: row.payment_date,
      sender_note: row.sender_note,
      rejection_reason: row.rejection_reason,
      verified_at: row.verified_at,
      created_at: row.created_at,
      has_proof: hasProof,
      proof_signed_url: hasProof ? (signedUrlMap.get(cleanPath) ?? null) : null,
      proof_is_pdf: hasProof && cleanPath.toLowerCase().endsWith(".pdf"),
    };
  });

  const subtotalAmount = Number(booking.subtotal_amount);
  const discountAmount = Number(booking.discount_amount);
  const extraChargeAmount = Number(booking.extra_charge_amount);
  const totalAmount =
    booking.total_amount !== null
      ? Number(booking.total_amount)
      : subtotalAmount - discountAmount + extraChargeAmount;
  const dpAmount = Number(booking.dp_amount);

  const paymentSummary = calculateBookingPaymentSummary({
    totalAmount,
    dpAmount,
    bookingStatus: booking.status,
    payments: payments.map((p) => ({
      payment_type: p.payment_type,
      status: p.status,
      amount: p.amount,
    })),
  });

  const proofUploadCount = proofPaths.length;
  const eligibility = evaluateGuestProofEligibility({
    bookingStatus: booking.status,
    dpAmount,
    netPaidAmount: paymentSummary.net_paid_amount,
    remainingAmount: paymentSummary.remaining_amount,
    proofUploadCount,
  });

  return {
    id: booking.id,
    booking_code: booking.booking_code,
    guest_name: booking.guest_name,
    guest_whatsapp: booking.guest_whatsapp,
    guest_email: booking.guest_email,
    check_in: booking.check_in,
    check_out: booking.check_out,
    nights_count: Number(booking.nights_count),
    guest_count: Number(booking.guest_count),
    special_requests: booking.special_requests,
    status: booking.status,
    hold_expires_at: booking.hold_expires_at,
    price_breakdown: parsePriceBreakdown(booking.price_breakdown),
    subtotal_amount: subtotalAmount,
    discount_amount: discountAmount,
    discount_reason: booking.discount_reason,
    extra_charge_amount: extraChargeAmount,
    extra_charge_note: booking.extra_charge_note,
    total_amount: totalAmount,
    dp_percentage_snapshot: Number(booking.dp_percentage_snapshot),
    dp_amount: dpAmount,
    cancellation_reason: booking.cancellation_reason,
    confirmed_at: booking.confirmed_at,
    completed_at: booking.completed_at,
    cancelled_at: booking.cancelled_at,
    created_at: booking.created_at,
    server_now: new Date().toISOString(),
    payment_summary: paymentSummary,
    payments,
    proof_upload_count: proofUploadCount,
    max_proof_uploads: MAX_PROOF_UPLOADS_PER_BOOKING,
    can_upload_proof: eligibility.canUploadProof,
    default_payment_type: eligibility.defaultPaymentType,
    default_payment_amount: eligibility.defaultPaymentAmount,
    villa: {
      name: settingsRes.data.name,
      address: settingsRes.data.address,
      maps_url: settingsRes.data.maps_url,
      check_in_time: settingsRes.data.check_in_time,
      check_out_time: settingsRes.data.check_out_time,
      timezone: settingsRes.data.timezone,
      bank_name: settingsRes.data.bank_name,
      bank_account_number: settingsRes.data.bank_account_number,
      bank_account_holder: settingsRes.data.bank_account_holder,
      payment_notes: settingsRes.data.payment_notes,
      whatsapp_number: settingsRes.data.whatsapp_number,
    },
  };
}
