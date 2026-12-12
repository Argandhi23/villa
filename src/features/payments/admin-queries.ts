import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_noStore as noStore } from "next/cache";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import {
  ADMIN_PAYMENT_METHOD_OPTIONS,
  sanitizePaymentSearchTerm,
} from "@/features/payments/admin-schemas";
import type {
  AdminBookingPickerOption,
  AdminPaymentLedgerFilters,
  AdminPaymentLedgerItem,
  AdminPaymentLedgerResult,
  AdminPaymentLedgerTotals,
} from "@/features/payments/admin-types";
import { createSignedProofUrlMap } from "@/features/payments/signed-url";
import { getPublicVillaSettings } from "@/features/villa/queries";
import {
  DEFAULT_TIMEZONE,
  getTodayJakartaIso,
  parseIsoDateStrict,
} from "@/lib/format";
import { normalizeIndonesianPhone } from "@/lib/phone";
import { calculateBookingPaymentSummary } from "@/lib/pricing";
import type { PaymentStatus, PaymentType } from "@/types/action";
import type { Database } from "@/types/database";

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

function mergeAvailableMethods(dbMethods: readonly string[]): string[] {
  const seen = new Set<string>(ADMIN_PAYMENT_METHOD_OPTIONS);
  const result: string[] = [...ADMIN_PAYMENT_METHOD_OPTIONS];
  for (const method of dbMethods) {
    const clean = method.trim();
    if (clean.length > 0 && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

/**
 * Mengambil buku besar seluruh transaksi pembayaran Admin yang di-join dengan `bookings`
 * melalui `server.ts` (RLS Admin penuh) dan menghasilkan Signed URL privat untuk bukti transfer.
 */
export async function getAdminPaymentLedger(
  supabase: SupabaseClient<Database>,
  filters: AdminPaymentLedgerFilters
): Promise<AdminPaymentLedgerResult> {
  noStore();

  const [, cachedSettings] = await Promise.all([
    triggerLazyHoldExpiry(supabase),
    getPublicVillaSettings(),
  ]);

  const timeZone = cachedSettings?.timezone?.trim() || DEFAULT_TIMEZONE;
  const todayIso = getTodayIsoInTimeZone(timeZone);

  const pageSize = Math.max(1, Math.min(50, filters.pageSize));
  const page = Math.max(1, filters.page);
  const rangeStart = (page - 1) * pageSize;
  const rangeEnd = rangeStart + pageSize - 1;

  const sanitizedSearch = sanitizePaymentSearchTerm(filters.q);
  const validFrom =
    filters.from && parseIsoDateStrict(filters.from) ? filters.from : "";
  const validTo =
    filters.to && parseIsoDateStrict(filters.to) ? filters.to : "";

  const emptyTotals: AdminPaymentLedgerTotals = {
    verifiedInflow: 0,
    verifiedRefund: 0,
    verifiedNet: 0,
    pendingCountInFilter: 0,
    pendingAmountInFilter: 0,
  };

  function buildLedgerAndTotalsQueries(matchedBookingIds: string[] | null) {
    let ledgerQuery = supabase
      .from("payments")
      .select(
        "id, booking_id, payment_type, status, amount, payment_method, payment_date, proof_path, sender_note, rejection_reason, admin_notes, verified_at, created_at, bookings!inner(id, booking_code, room_name_snapshot, room_unit_label_snapshot, guest_name, guest_whatsapp, check_in, check_out, status, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount)",
        { count: "exact" }
      )
      .order("created_at", { ascending: false });

    let totalsQuery = supabase
      .from("payments")
      .select("payment_type, status, amount");

    if (filters.status !== "all") {
      ledgerQuery = ledgerQuery.eq("status", filters.status);
      totalsQuery = totalsQuery.eq("status", filters.status);
    }
    if (filters.paymentType !== "all") {
      ledgerQuery = ledgerQuery.eq("payment_type", filters.paymentType);
      totalsQuery = totalsQuery.eq("payment_type", filters.paymentType);
    }
    if (filters.paymentMethod !== "all") {
      ledgerQuery = ledgerQuery.eq("payment_method", filters.paymentMethod);
      totalsQuery = totalsQuery.eq("payment_method", filters.paymentMethod);
    }
    if (validFrom) {
      ledgerQuery = ledgerQuery.gte("payment_date", validFrom);
      totalsQuery = totalsQuery.gte("payment_date", validFrom);
    }
    if (validTo) {
      ledgerQuery = ledgerQuery.lte("payment_date", validTo);
      totalsQuery = totalsQuery.lte("payment_date", validTo);
    }
    if (matchedBookingIds !== null) {
      ledgerQuery = ledgerQuery.in("booking_id", matchedBookingIds);
      totalsQuery = totalsQuery.in("booking_id", matchedBookingIds);
    }

    return { ledgerQuery: ledgerQuery.range(rangeStart, rangeEnd), totalsQuery };
  }

  const pendingCountPromise =
    filters.status === "pending_verification" &&
    sanitizedSearch.length === 0 &&
    filters.paymentType === "all" &&
    filters.paymentMethod === "all" &&
    !validFrom &&
    !validTo
      ? Promise.resolve({ count: null as number | null })
      : supabase
          .from("payments")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending_verification");

  const methodsPromise = supabase
    .from("payments")
    .select("payment_method")
    .order("created_at", { ascending: false })
    .limit(250);

  let ledgerRes;
  let totalsRes;
  let pendingVerificationCount = 0;
  let availableMethods: string[] = [];

  if (sanitizedSearch.length === 0) {
    // Fast path: 1 batch paralel tunggal (tanpa waterfall 2 tahap)
    const { ledgerQuery, totalsQuery } = buildLedgerAndTotalsQueries(null);
    const [pendingCountRes, methodsRes, fetchedLedger, fetchedTotals] =
      await Promise.all([
        pendingCountPromise,
        methodsPromise,
        ledgerQuery,
        totalsQuery,
      ]);

    ledgerRes = fetchedLedger;
    totalsRes = fetchedTotals;
    pendingVerificationCount =
      pendingCountRes.count ?? fetchedLedger.count ?? 0;
    availableMethods = mergeAvailableMethods(
      (methodsRes.data ?? []).map((row) => row.payment_method)
    );
  } else {
    const orClauses = [
      `booking_code.ilike.%${sanitizedSearch}%`,
      `guest_name.ilike.%${sanitizedSearch}%`,
      `guest_whatsapp.ilike.%${sanitizedSearch}%`,
    ];
    const digitsOnly = sanitizedSearch.replace(/[\s\-+.]/g, "");
    const normalizedPhone = normalizeIndonesianPhone(sanitizedSearch);
    if (normalizedPhone) {
      orClauses.push(`guest_whatsapp.ilike.%${normalizedPhone}%`);
    } else if (/^08\d{2,}$/.test(digitsOnly)) {
      orClauses.push(`guest_whatsapp.ilike.%62${digitsOnly.slice(1)}%`);
    }

    const [pendingCountRes, methodsRes, matchedBookingIdsRes] =
      await Promise.all([
        pendingCountPromise,
        methodsPromise,
        supabase
          .from("bookings")
          .select("id")
          .or(orClauses.join(","))
          .limit(1000),
      ]);

    if (matchedBookingIdsRes.error) {
      throw new Error(
        `Gagal mencari pemesanan terkait pembayaran: ${matchedBookingIdsRes.error.message}`
      );
    }

    pendingVerificationCount = pendingCountRes.count ?? 0;
    availableMethods = mergeAvailableMethods(
      (methodsRes.data ?? []).map((row) => row.payment_method)
    );

    const matchedBookingIds = (matchedBookingIdsRes.data ?? []).map(
      (row) => row.id
    );
    if (matchedBookingIds.length === 0) {
      return {
        items: [],
        totalCount: 0,
        page,
        pageSize,
        totalPages: 1,
        pendingVerificationCount,
        totals: emptyTotals,
        availableMethods,
        todayIso,
        timeZone,
      };
    }

    const { ledgerQuery, totalsQuery } =
      buildLedgerAndTotalsQueries(matchedBookingIds);
    [ledgerRes, totalsRes] = await Promise.all([ledgerQuery, totalsQuery]);
  }

  if (ledgerRes.error) {
    throw new Error(
      `Gagal memuat daftar transaksi pembayaran: ${ledgerRes.error.message}`
    );
  }

  const totals: AdminPaymentLedgerTotals = { ...emptyTotals };
  for (const row of totalsRes.data ?? []) {
    const amount = Number(row.amount);
    if (row.status === "verified") {
      if (row.payment_type === "refund") {
        totals.verifiedRefund += amount;
      } else {
        totals.verifiedInflow += amount;
      }
    } else if (row.status === "pending_verification") {
      totals.pendingCountInFilter += 1;
      totals.pendingAmountInFilter += amount;
    }
  }
  totals.verifiedNet = totals.verifiedInflow - totals.verifiedRefund;

  const rawRows = ledgerRes.data ?? [];
  const proofPaths = rawRows
    .map((row) => row.proof_path)
    .filter(
      (path): path is string =>
        typeof path === "string" && path.trim().length > 0
    );

  // Gunakan client server.ts (RLS Admin pada bucket privat payment-proofs)
  const signedUrlMap = await createSignedProofUrlMap(supabase, proofPaths);

  const items: AdminPaymentLedgerItem[] = rawRows.map((row) => {
    const bookingRel = Array.isArray(row.bookings)
      ? row.bookings[0]
      : row.bookings;

    const subtotalAmount = Number(bookingRel.subtotal_amount);
    const discountAmount = Number(bookingRel.discount_amount);
    const extraChargeAmount = Number(bookingRel.extra_charge_amount);
    const bookingTotalAmount =
      bookingRel.total_amount !== null
        ? Number(bookingRel.total_amount)
        : subtotalAmount - discountAmount + extraChargeAmount;

    const cleanPath = row.proof_path?.trim() ?? "";
    const hasProof = cleanPath.length > 0;

    return {
      id: row.id,
      booking_id: row.booking_id,
      booking_code: bookingRel.booking_code,
      room_name_snapshot: bookingRel.room_name_snapshot,
      room_unit_label_snapshot: bookingRel.room_unit_label_snapshot,
      guest_name: bookingRel.guest_name,
      guest_whatsapp: bookingRel.guest_whatsapp,
      booking_status: bookingRel.status,
      booking_check_in: bookingRel.check_in,
      booking_check_out: bookingRel.check_out,
      booking_total_amount: bookingTotalAmount,
      booking_dp_amount: Number(bookingRel.dp_amount),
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
      proof_signed_url: hasProof
        ? (signedUrlMap.get(cleanPath) ?? null)
        : null,
      proof_is_pdf: hasProof && cleanPath.toLowerCase().endsWith(".pdf"),
    };
  });

  const totalCount = ledgerRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages,
    pendingVerificationCount,
    totals,
    availableMethods,
    todayIso,
    timeZone,
  };
}

/**
 * Mengambil daftar pemesanan yang dapat dicatat pembayaran/refund manualnya
 * untuk pemilih searchable di dialog "+ Catat Pembayaran Manual".
 */
export async function getAdminPaymentBookingOptions(
  supabase: SupabaseClient<Database>
): Promise<AdminBookingPickerOption[]> {
  noStore();

  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, booking_code, room_name_snapshot, room_unit_label_snapshot, guest_name, guest_whatsapp, check_in, check_out, status, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, payments(payment_type, status, amount)"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(
      `Gagal memuat daftar pemesanan untuk pencatatan pembayaran: ${error.message}`
    );
  }

  const options: AdminBookingPickerOption[] = [];

  for (const row of data ?? []) {
    const subtotalAmount = Number(row.subtotal_amount);
    const discountAmount = Number(row.discount_amount);
    const extraChargeAmount = Number(row.extra_charge_amount);
    const totalAmount =
      row.total_amount !== null
        ? Number(row.total_amount)
        : subtotalAmount - discountAmount + extraChargeAmount;
    const dpAmount = Number(row.dp_amount);

    const summary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: row.status,
      payments: (row.payments ?? []).map((payment) => ({
        payment_type: payment.payment_type as PaymentType,
        status: payment.status as PaymentStatus,
        amount: Number(payment.amount),
      })),
    });

    const isClosed = row.status === "cancelled" || row.status === "expired";
    if (isClosed && summary.net_paid_amount <= 0) {
      continue;
    }

    options.push({
      id: row.id,
      booking_code: row.booking_code,
      room_name_snapshot: row.room_name_snapshot,
      room_unit_label_snapshot: row.room_unit_label_snapshot,
      guest_name: row.guest_name,
      guest_whatsapp: row.guest_whatsapp,
      check_in: row.check_in,
      check_out: row.check_out,
      status: row.status,
      total_amount: totalAmount,
      dp_amount: dpAmount,
      net_paid_amount: summary.net_paid_amount,
      remaining_amount: summary.remaining_amount,
      overpaid_amount: summary.overpaid_amount,
    });
  }

  return options;
}
