import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_noStore as noStore } from "next/cache";
import { addDaysIso } from "@/features/availability/calendar-utils";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import { DEFAULT_LOCALE, DEFAULT_TIMEZONE, getTodayJakartaIso } from "@/lib/format";
import {
  calculateBookingPaymentSummary,
  type BookingPaymentSummary,
} from "@/lib/pricing";
import type { BookingStatus, PaymentStatus, PaymentType } from "@/types/action";
import type { Database } from "@/types/database";

export interface DashboardTodayStayItem {
  id: string;
  booking_code: string;
  guest_name: string;
  check_in: string;
  check_out: string;
}

export interface DashboardPendingProofItem {
  id: string;
  booking_id: string;
  booking_code: string;
  guest_name: string;
  check_in: string;
  check_out: string;
  booking_status: BookingStatus;
  payment_type: PaymentType;
  amount: number;
  payment_method: string;
  payment_date: string;
  sender_note: string | null;
  has_proof: boolean;
  created_at: string;
}

export interface DashboardUpcomingBookingItem {
  id: string;
  booking_code: string;
  guest_name: string;
  guest_count: number;
  check_in: string;
  check_out: string;
  nights_count: number;
  total_amount: number;
  payment_summary: BookingPaymentSummary;
}

export interface AdminDashboardData {
  todayIso: string;
  monthLabel: string;
  timeZone: string;
  kpis: {
    totalBookingsMonth: number;
    totalBookingsAllTime: number;
    todayNewBookingsCount: number;
    todayCheckIn: DashboardTodayStayItem | null;
    todayCheckOut: DashboardTodayStayItem | null;
    upcomingReservationsCount: number;
    nearestUpcomingCheckIn: string | null;
    waitingPaymentOrConfirmationCount: number;
    pendingProofsCount: number;
    monthlyVerifiedRevenue: number;
    cumulativeVerifiedRevenue: number;
  };
  pendingProofQueue: DashboardPendingProofItem[];
  upcomingReservations: DashboardUpcomingBookingItem[];
}

function getMonthBoundsFromIso(isoDate: string): {
  monthStartIso: string;
  monthEndIso: string;
  monthLabel: string;
} {
  const [yearStr, monthStr] = isoDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const lastDay = new Date(Date.UTC(year, month, 0, 12, 0, 0)).getUTCDate();
  const monthPadded = String(month).padStart(2, "0");

  const monthLabel = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)));

  return {
    monthStartIso: `${year}-${monthPadded}-01`,
    monthEndIso: `${year}-${monthPadded}-${String(lastDay).padStart(2, "0")}`,
    monthLabel,
  };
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
 * Mengambil seluruh data KPI Dashboard Admin (A1), antrean verifikasi bukti transfer,
 * dan 5 reservasi mendatang terdekat.
 * WAJIB menerima client dari `server.ts` agar seluruh query tetap melewati RLS Admin.
 */
export async function getAdminDashboardData(
  supabase: SupabaseClient<Database>
): Promise<AdminDashboardData> {
  noStore();

  // Pastikan hold yang sudah melewati batas waktu langsung berstatus expired
  await triggerLazyHoldExpiry(supabase);

  const { data: settingsRow } = await supabase
    .from("villa_settings")
    .select("timezone")
    .eq("id", 1)
    .maybeSingle();

  const timeZone = settingsRow?.timezone?.trim() || DEFAULT_TIMEZONE;
  const todayIso = getTodayIsoInTimeZone(timeZone);
  const tomorrowIso = addDaysIso(todayIso, 1);
  const { monthStartIso, monthEndIso, monthLabel } =
    getMonthBoundsFromIso(todayIso);

  // Rentang hari ini pada WIB (+07:00) untuk filter created_at
  const todayStartTimestamp = `${todayIso}T00:00:00+07:00`;
  const tomorrowStartTimestamp = `${tomorrowIso}T00:00:00+07:00`;

  const [
    monthlyReportRes,
    allTimeConfirmedCountRes,
    todayCreatedCountRes,
    todayActivityRes,
    upcomingCountRes,
    waitingBookingsCountRes,
    pendingQueueRes,
    verifiedPaymentsRes,
    upcomingListRes,
  ] = await Promise.all([
    supabase.rpc("get_financial_report", {
      p_start: monthStartIso,
      p_end: monthEndIso,
    }),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .in("status", ["confirmed", "completed"]),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .gte("created_at", todayStartTimestamp)
      .lt("created_at", tomorrowStartTimestamp),
    supabase
      .from("bookings")
      .select("id, booking_code, guest_name, check_in, check_out")
      .eq("status", "confirmed")
      .or(`check_in.eq.${todayIso},check_out.eq.${todayIso}`),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "confirmed")
      .gte("check_in", todayIso),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .in("status", ["awaiting_payment", "awaiting_confirmation"]),
    supabase
      .from("payments")
      .select(
        "id, booking_id, payment_type, amount, payment_method, payment_date, proof_path, sender_note, created_at, bookings!inner(booking_code, guest_name, check_in, check_out, status)",
        { count: "exact" }
      )
      .eq("status", "pending_verification")
      .order("created_at", { ascending: true })
      .limit(15),
    supabase
      .from("payments")
      .select("payment_type, amount")
      .eq("status", "verified"),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, guest_name, guest_count, check_in, check_out, nights_count, status, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, payments(payment_type, status, amount)"
      )
      .eq("status", "confirmed")
      .gte("check_in", todayIso)
      .order("check_in", { ascending: true })
      .limit(5),
  ]);

  if (monthlyReportRes.error) {
    throw new Error(
      `Gagal memuat ringkasan laporan bulan ini: ${monthlyReportRes.error.message}`
    );
  }
  if (allTimeConfirmedCountRes.error) {
    throw new Error(
      `Gagal menghitung total pemesanan: ${allTimeConfirmedCountRes.error.message}`
    );
  }
  if (todayCreatedCountRes.error) {
    throw new Error(
      `Gagal menghitung booking hari ini: ${todayCreatedCountRes.error.message}`
    );
  }
  if (todayActivityRes.error) {
    throw new Error(
      `Gagal memuat aktivitas check-in/out hari ini: ${todayActivityRes.error.message}`
    );
  }
  if (upcomingCountRes.error) {
    throw new Error(
      `Gagal menghitung reservasi mendatang: ${upcomingCountRes.error.message}`
    );
  }
  if (waitingBookingsCountRes.error) {
    throw new Error(
      `Gagal menghitung pesanan menunggu pembayaran: ${waitingBookingsCountRes.error.message}`
    );
  }
  if (pendingQueueRes.error) {
    throw new Error(
      `Gagal memuat antrean verifikasi bukti transfer: ${pendingQueueRes.error.message}`
    );
  }
  if (verifiedPaymentsRes.error) {
    throw new Error(
      `Gagal memuat total pendapatan kumulatif: ${verifiedPaymentsRes.error.message}`
    );
  }
  if (upcomingListRes.error) {
    throw new Error(
      `Gagal memuat reservasi mendatang terdekat: ${upcomingListRes.error.message}`
    );
  }

  const reportRow = Array.isArray(monthlyReportRes.data)
    ? monthlyReportRes.data[0]
    : null;

  const monthlyVerifiedRevenue = Number(reportRow?.verified_cash_received ?? 0);
  const totalBookingsMonth = Number(reportRow?.booking_count ?? 0);

  let cumulativeVerifiedRevenue = 0;
  for (const row of verifiedPaymentsRes.data ?? []) {
    const amount = Number(row.amount);
    if (row.payment_type === "refund") {
      cumulativeVerifiedRevenue -= amount;
    } else {
      cumulativeVerifiedRevenue += amount;
    }
  }

  const todayRows = todayActivityRes.data ?? [];
  const todayCheckInRow =
    todayRows.find((row) => row.check_in === todayIso) ?? null;
  const todayCheckOutRow =
    todayRows.find((row) => row.check_out === todayIso) ?? null;

  const pendingProofQueue: DashboardPendingProofItem[] = (
    pendingQueueRes.data ?? []
  ).map((row) => {
    const bookingRel = Array.isArray(row.bookings)
      ? row.bookings[0]
      : row.bookings;

    return {
      id: row.id,
      booking_id: row.booking_id,
      booking_code: bookingRel?.booking_code ?? "-",
      guest_name: bookingRel?.guest_name ?? "-",
      check_in: bookingRel?.check_in ?? "",
      check_out: bookingRel?.check_out ?? "",
      booking_status: (bookingRel?.status ??
        "awaiting_confirmation") as BookingStatus,
      payment_type: row.payment_type,
      amount: Number(row.amount),
      payment_method: row.payment_method,
      payment_date: row.payment_date,
      sender_note: row.sender_note,
      has_proof: Boolean(row.proof_path && row.proof_path.trim().length > 0),
      created_at: row.created_at,
    };
  });

  const upcomingReservations: DashboardUpcomingBookingItem[] = (
    upcomingListRes.data ?? []
  ).map((row) => {
    const subtotalAmount = Number(row.subtotal_amount);
    const discountAmount = Number(row.discount_amount);
    const extraChargeAmount = Number(row.extra_charge_amount);
    const totalAmount =
      row.total_amount !== null
        ? Number(row.total_amount)
        : subtotalAmount - discountAmount + extraChargeAmount;
    const dpAmount = Number(row.dp_amount);

    const paymentEntries = (row.payments ?? []).map((payment) => ({
      payment_type: payment.payment_type as PaymentType,
      status: payment.status as PaymentStatus,
      amount: Number(payment.amount),
    }));

    const paymentSummary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: row.status,
      payments: paymentEntries,
    });

    return {
      id: row.id,
      booking_code: row.booking_code,
      guest_name: row.guest_name,
      guest_count: Number(row.guest_count),
      check_in: row.check_in,
      check_out: row.check_out,
      nights_count: Number(row.nights_count),
      total_amount: totalAmount,
      payment_summary: paymentSummary,
    };
  });

  return {
    todayIso,
    monthLabel,
    timeZone,
    kpis: {
      totalBookingsMonth,
      totalBookingsAllTime: allTimeConfirmedCountRes.count ?? 0,
      todayNewBookingsCount: todayCreatedCountRes.count ?? 0,
      todayCheckIn: todayCheckInRow,
      todayCheckOut: todayCheckOutRow,
      upcomingReservationsCount: upcomingCountRes.count ?? 0,
      nearestUpcomingCheckIn: upcomingReservations[0]?.check_in ?? null,
      waitingPaymentOrConfirmationCount: waitingBookingsCountRes.count ?? 0,
      pendingProofsCount: pendingQueueRes.count ?? pendingProofQueue.length,
      monthlyVerifiedRevenue,
      cumulativeVerifiedRevenue,
    },
    pendingProofQueue,
    upcomingReservations,
  };
}
