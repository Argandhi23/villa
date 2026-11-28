import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_noStore as noStore } from "next/cache";
import { z } from "zod";
import { addDaysIso } from "@/features/availability/calendar-utils";
import { sanitizePostgrestSearchTerm } from "@/features/booking/admin-schemas";
import type {
  AdminBookingDetail,
  AdminBookingListFilters,
  AdminBookingListItem,
  AdminBookingListResult,
  AdminBookingPaymentItem,
  AdminBookingPricingContext,
  AdminCustomerOption,
} from "@/features/booking/admin-types";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import { createSignedProofUrlMap } from "@/features/payments/signed-url";
import {
  DEFAULT_TIMEZONE,
  getTodayJakartaIso,
  parseIsoDateStrict,
} from "@/lib/format";
import { normalizeIndonesianPhone } from "@/lib/phone";
import {
  calculateBookingPaymentSummary,
  type SpecialRateInput,
} from "@/lib/pricing";
import type {
  NightlyPriceBreakdownItem,
  PaymentStatus,
  PaymentType,
} from "@/types/action";
import type { Database } from "@/types/database";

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

function getTodayIsoInTimeZone(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback Asia/Jakarta
  }
  return getTodayJakartaIso();
}

/**
 * Mengambil daftar pemesanan Admin dengan pencarian (nama/kode/WA), filter status,
 * rentang tanggal check-in, dan pagination menggunakan `server.ts` (RLS aktif).
 */
export async function getAdminBookingList(
  supabase: SupabaseClient<Database>,
  filters: AdminBookingListFilters
): Promise<AdminBookingListResult> {
  noStore();

  await triggerLazyHoldExpiry(supabase);

  const pageSize = Math.max(1, Math.min(50, filters.pageSize));
  const page = Math.max(1, filters.page);
  const rangeStart = (page - 1) * pageSize;
  const rangeEnd = rangeStart + pageSize - 1;

  let query = supabase
    .from("bookings")
    .select(
      "id, booking_code, customer_id, guest_name, guest_whatsapp, guest_email, check_in, check_out, nights_count, guest_count, status, source, hold_expires_at, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, created_at, payments(payment_type, status, amount)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.from && parseIsoDateStrict(filters.from)) {
    query = query.gte("check_in", filters.from);
  }

  if (filters.to && parseIsoDateStrict(filters.to)) {
    query = query.lte("check_in", filters.to);
  }

  const sanitizedSearch = sanitizePostgrestSearchTerm(filters.q);
  if (sanitizedSearch.length > 0) {
    const orClauses = [
      `booking_code.ilike.%${sanitizedSearch}%`,
      `guest_name.ilike.%${sanitizedSearch}%`,
      `guest_whatsapp.ilike.%${sanitizedSearch}%`,
    ];

    // Bila admin mengetik nomor WA lokal (mis. 0812...), cari juga format kanonik 628...
    const digitsOnly = sanitizedSearch.replace(/[\s\-+.]/g, "");
    const normalizedPhone = normalizeIndonesianPhone(sanitizedSearch);
    if (normalizedPhone) {
      orClauses.push(`guest_whatsapp.ilike.%${normalizedPhone}%`);
    } else if (/^08\d{2,}$/.test(digitsOnly)) {
      orClauses.push(`guest_whatsapp.ilike.%62${digitsOnly.slice(1)}%`);
    }

    query = query.or(orClauses.join(","));
  }

  const [bookingsRes, settingsRes] = await Promise.all([
    query.range(rangeStart, rangeEnd),
    supabase
      .from("villa_settings")
      .select("timezone")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (bookingsRes.error) {
    throw new Error(
      `Gagal memuat daftar pemesanan: ${bookingsRes.error.message}`
    );
  }

  const timeZone = settingsRes.data?.timezone?.trim() || DEFAULT_TIMEZONE;
  const todayIso = getTodayIsoInTimeZone(timeZone);
  const totalCount = bookingsRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const items: AdminBookingListItem[] = (bookingsRes.data ?? []).map((row) => {
    const subtotalAmount = Number(row.subtotal_amount);
    const discountAmount = Number(row.discount_amount);
    const extraChargeAmount = Number(row.extra_charge_amount);
    const totalAmount =
      row.total_amount !== null
        ? Number(row.total_amount)
        : subtotalAmount - discountAmount + extraChargeAmount;
    const dpAmount = Number(row.dp_amount);

    const rawPayments = row.payments ?? [];
    const paymentEntries = rawPayments.map((payment) => ({
      payment_type: payment.payment_type as PaymentType,
      status: payment.status as PaymentStatus,
      amount: Number(payment.amount),
    }));

    const pendingProofsCount = rawPayments.filter(
      (payment) => payment.status === "pending_verification"
    ).length;

    const paymentSummary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: row.status,
      payments: paymentEntries,
    });

    return {
      id: row.id,
      booking_code: row.booking_code,
      customer_id: row.customer_id,
      guest_name: row.guest_name,
      guest_whatsapp: row.guest_whatsapp,
      guest_email: row.guest_email,
      check_in: row.check_in,
      check_out: row.check_out,
      nights_count: Number(row.nights_count),
      guest_count: Number(row.guest_count),
      status: row.status,
      source: row.source === "admin_manual" ? "admin_manual" : "website",
      hold_expires_at: row.hold_expires_at,
      subtotal_amount: subtotalAmount,
      discount_amount: discountAmount,
      extra_charge_amount: extraChargeAmount,
      total_amount: totalAmount,
      dp_amount: dpAmount,
      created_at: row.created_at,
      payment_summary: paymentSummary,
      pending_proofs_count: pendingProofsCount,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages,
    todayIso,
    timeZone,
  };
}

/**
 * Memuat konteks tarif villa, special_rates, dan daftar pelanggan untuk
 * kalkulator live pada dialog "+ Booking Manual".
 */
export async function getAdminManualBookingContext(
  supabase: SupabaseClient<Database>
): Promise<AdminBookingPricingContext> {
  noStore();

  const todayFallback = getTodayJakartaIso();
  const ratesFrom = addDaysIso(todayFallback, -30);
  const ratesTo = addDaysIso(todayFallback, 400);

  const [settingsRes, specialRatesRes, customersRes] = await Promise.all([
    supabase
      .from("villa_settings")
      .select(
        "timezone, max_guests, weekday_price, weekend_price, weekend_nights, dp_percentage, hold_hours, check_in_time, check_out_time"
      )
      .eq("id", 1)
      .single(),
    supabase
      .from("special_rates")
      .select("rate_date, nightly_price, label")
      .gte("rate_date", ratesFrom)
      .lte("rate_date", ratesTo)
      .order("rate_date", { ascending: true }),
    supabase
      .from("customers")
      .select("id, full_name, whatsapp_number, email")
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  if (settingsRes.error || !settingsRes.data) {
    throw new Error("Pengaturan Villa Pondok Rummi belum tersedia.");
  }

  const timeZone = settingsRes.data.timezone?.trim() || DEFAULT_TIMEZONE;
  const todayIso = getTodayIsoInTimeZone(timeZone);

  const specialRates: SpecialRateInput[] = (specialRatesRes.data ?? []).map(
    (row) => ({
      rate_date: row.rate_date,
      nightly_price: Number(row.nightly_price),
      label: row.label,
    })
  );

  const customers: AdminCustomerOption[] = (customersRes.data ?? []).map(
    (row) => ({
      id: row.id,
      full_name: row.full_name,
      whatsapp_number: row.whatsapp_number,
      email: row.email,
    })
  );

  return {
    todayIso,
    timeZone,
    maxGuests: Number(settingsRes.data.max_guests),
    weekdayPrice: Number(settingsRes.data.weekday_price),
    weekendPrice: Number(settingsRes.data.weekend_price),
    weekendNights: (settingsRes.data.weekend_nights ?? [5, 6]).map(Number),
    dpPercentage: Number(settingsRes.data.dp_percentage),
    holdHours: Number(settingsRes.data.hold_hours),
    checkInTime: settingsRes.data.check_in_time,
    checkOutTime: settingsRes.data.check_out_time,
    specialRates,
    customers,
  };
}

/**
 * Mengambil detail lengkap satu pemesanan Admin termasuk pelanggan,
 * daftar pembayaran + Signed URL bukti (lewat RLS Storage Admin),
 * pengaturan villa (untuk WA presets & info rekening), dan special_rates
 * (untuk live preview reschedule).
 */
export async function getAdminBookingDetail(
  supabase: SupabaseClient<Database>,
  bookingId: string
): Promise<AdminBookingDetail | null> {
  noStore();

  if (!z.uuid().safeParse(bookingId).success) {
    return null;
  }

  await triggerLazyHoldExpiry(supabase);

  const todayFallback = getTodayJakartaIso();
  const ratesFrom = addDaysIso(todayFallback, -30);
  const ratesTo = addDaysIso(todayFallback, 400);

  const [bookingRes, paymentsRes, settingsRes, specialRatesRes] =
    await Promise.all([
      supabase
        .from("bookings")
        .select(
          "id, booking_code, customer_id, guest_name, guest_whatsapp, guest_email, check_in, check_out, nights_count, guest_count, special_requests, status, source, hold_expires_at, price_breakdown, subtotal_amount, discount_amount, discount_reason, extra_charge_amount, extra_charge_note, total_amount, dp_percentage_snapshot, dp_amount, cancellation_reason, admin_notes, confirmed_at, completed_at, cancelled_at, created_at, updated_at, customers(address, internal_notes)"
        )
        .eq("id", bookingId)
        .maybeSingle(),
      supabase
        .from("payments")
        .select(
          "id, payment_type, status, amount, payment_method, payment_date, proof_path, sender_note, rejection_reason, admin_notes, verified_at, created_at"
        )
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: false }),
      supabase
        .from("villa_settings")
        .select(
          "name, address, maps_url, check_in_time, check_out_time, timezone, weekday_price, weekend_price, weekend_nights, dp_percentage, hold_hours, bank_name, bank_account_number, bank_account_holder"
        )
        .eq("id", 1)
        .single(),
      supabase
        .from("special_rates")
        .select("rate_date, nightly_price, label")
        .gte("rate_date", ratesFrom)
        .lte("rate_date", ratesTo)
        .order("rate_date", { ascending: true }),
    ]);

  if (bookingRes.error) {
    throw new Error(
      `Gagal memuat detail pemesanan: ${bookingRes.error.message}`
    );
  }

  if (!bookingRes.data) {
    return null;
  }

  if (paymentsRes.error) {
    throw new Error(
      `Gagal memuat daftar pembayaran pesanan: ${paymentsRes.error.message}`
    );
  }

  if (settingsRes.error || !settingsRes.data) {
    throw new Error("Pengaturan Villa Pondok Rummi belum tersedia.");
  }

  const booking = bookingRes.data;
  const rawPayments = paymentsRes.data ?? [];
  const proofPaths = rawPayments
    .map((p) => p.proof_path)
    .filter((p): p is string => typeof p === "string" && p.trim().length > 0);

  // Gunakan client server.ts (RLS Admin pada bucket privat payment-proofs)
  const signedUrlMap = await createSignedProofUrlMap(supabase, proofPaths);

  const payments: AdminBookingPaymentItem[] = rawPayments.map((row) => {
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
      admin_notes: row.admin_notes,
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
    payments: payments.map((payment) => ({
      payment_type: payment.payment_type,
      status: payment.status,
      amount: payment.amount,
    })),
  });

  const customerRel = Array.isArray(booking.customers)
    ? booking.customers[0]
    : booking.customers;

  const timeZone = settingsRes.data.timezone?.trim() || DEFAULT_TIMEZONE;
  const todayIso = getTodayIsoInTimeZone(timeZone);
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

  return {
    id: booking.id,
    booking_code: booking.booking_code,
    customer_id: booking.customer_id,
    guest_name: booking.guest_name,
    guest_whatsapp: booking.guest_whatsapp,
    guest_email: booking.guest_email,
    customer_address: customerRel?.address ?? null,
    customer_internal_notes: customerRel?.internal_notes ?? null,
    check_in: booking.check_in,
    check_out: booking.check_out,
    nights_count: Number(booking.nights_count),
    guest_count: Number(booking.guest_count),
    special_requests: booking.special_requests,
    status: booking.status,
    source: booking.source === "admin_manual" ? "admin_manual" : "website",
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
    admin_notes: booking.admin_notes,
    confirmed_at: booking.confirmed_at,
    completed_at: booking.completed_at,
    cancelled_at: booking.cancelled_at,
    created_at: booking.created_at,
    updated_at: booking.updated_at,
    server_now: new Date().toISOString(),
    today_iso: todayIso,
    site_url: siteUrl,
    payment_summary: paymentSummary,
    payments,
    villa: {
      name: settingsRes.data.name,
      address: settingsRes.data.address,
      maps_url: settingsRes.data.maps_url,
      check_in_time: settingsRes.data.check_in_time,
      check_out_time: settingsRes.data.check_out_time,
      timezone: timeZone,
      weekday_price: Number(settingsRes.data.weekday_price),
      weekend_price: Number(settingsRes.data.weekend_price),
      weekend_nights: (settingsRes.data.weekend_nights ?? [5, 6]).map(Number),
      dp_percentage: Number(settingsRes.data.dp_percentage),
      hold_hours: Number(settingsRes.data.hold_hours),
      bank_name: settingsRes.data.bank_name,
      bank_account_number: settingsRes.data.bank_account_number,
      bank_account_holder: settingsRes.data.bank_account_holder,
    },
    special_rates: (specialRatesRes.data ?? []).map((row) => ({
      rate_date: row.rate_date,
      nightly_price: Number(row.nightly_price),
      label: row.label,
    })),
  };
}
