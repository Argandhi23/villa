import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_noStore as noStore } from "next/cache";
import { addDaysIso } from "@/features/availability/calendar-utils";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import { getPublicVillaSettings } from "@/features/villa/queries";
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
  room_name_snapshot: string;
  room_unit_label_snapshot: string;
  guest_name: string;
  check_in: string;
  check_out: string;
}

export interface DashboardPendingProofItem {
  id: string;
  booking_id: string;
  booking_code: string;
  room_name_snapshot: string;
  room_unit_label_snapshot: string;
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
  room_name_snapshot: string;
  room_unit_label_snapshot: string;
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
 * dan 5 reservasi mendatang terdekat dalam 1 batch paralel (RPC KPI agregat + 3 query terindeks).
 * WAJIB menerima client dari `server.ts` agar seluruh query tetap melewati RLS Admin.
 */
export async function getAdminDashboardData(
  supabase: SupabaseClient<Database>
): Promise<AdminDashboardData> {
  noStore();

  // Jalankan lazy hold expiry (throttled) + baca timezone dari cache secara paralel
  const [, cachedSettings] = await Promise.all([
    triggerLazyHoldExpiry(supabase),
    getPublicVillaSettings(),
  ]);

  const timeZone = cachedSettings?.timezone?.trim() || DEFAULT_TIMEZONE;
  const todayIso = getTodayIsoInTimeZone(timeZone);
  const tomorrowIso = addDaysIso(todayIso, 1);
  const { monthStartIso, monthEndIso, monthLabel } =
    getMonthBoundsFromIso(todayIso);

  // Rentang hari ini pada WIB (+07:00) untuk filter created_at
  const todayStartTimestamp = `${todayIso}T00:00:00+07:00`;
  const tomorrowStartTimestamp = `${tomorrowIso}T00:00:00+07:00`;

  const [kpisRpcRes, todayActivityRes, pendingQueueRes, upcomingListRes] =
    await Promise.all([
      supabase.rpc("get_admin_dashboard_kpis", {
        p_today: todayIso,
        p_month_start: monthStartIso,
        p_month_end: monthEndIso,
        p_today_start: todayStartTimestamp,
        p_tomorrow_start: tomorrowStartTimestamp,
      }),
      supabase
        .from("bookings")
        .select(
          "id, booking_code, room_name_snapshot, room_unit_label_snapshot, guest_name, check_in, check_out"
        )
        .eq("status", "confirmed")
        .or(`check_in.eq.${todayIso},check_out.eq.${todayIso}`),
      supabase
        .from("payments")
        .select(
          "id, booking_id, payment_type, amount, payment_method, payment_date, proof_path, sender_note, created_at, bookings!inner(booking_code, room_name_snapshot, room_unit_label_snapshot, guest_name, check_in, check_out, status)",
          { count: "exact" }
        )
        .eq("status", "pending_verification")
        .order("created_at", { ascending: true })
        .limit(15),
      supabase
        .from("bookings")
        .select(
          "id, booking_code, room_name_snapshot, room_unit_label_snapshot, guest_name, guest_count, check_in, check_out, nights_count, status, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, payments(payment_type, status, amount)"
        )
        .eq("status", "confirmed")
        .gte("check_in", todayIso)
        .order("check_in", { ascending: true })
        .limit(5),
    ]);

  if (kpisRpcRes.error) {
    throw new Error(
      `Gagal memuat ringkasan KPI Dashboard: ${kpisRpcRes.error.message}`
    );
  }
  if (todayActivityRes.error) {
    throw new Error(
      `Gagal memuat aktivitas check-in/out hari ini: ${todayActivityRes.error.message}`
    );
  }
  if (pendingQueueRes.error) {
    throw new Error(
      `Gagal memuat antrean verifikasi bukti transfer: ${pendingQueueRes.error.message}`
    );
  }
  if (upcomingListRes.error) {
    throw new Error(
      `Gagal memuat reservasi mendatang terdekat: ${upcomingListRes.error.message}`
    );
  }

  const kpiRow = Array.isArray(kpisRpcRes.data) ? kpisRpcRes.data[0] : null;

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
      room_name_snapshot: bookingRel?.room_name_snapshot ?? "-",
      room_unit_label_snapshot: bookingRel?.room_unit_label_snapshot ?? "",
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
      room_name_snapshot: row.room_name_snapshot,
      room_unit_label_snapshot: row.room_unit_label_snapshot,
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
      totalBookingsMonth: Number(kpiRow?.total_bookings_month ?? 0),
      totalBookingsAllTime: Number(kpiRow?.total_bookings_all_time ?? 0),
      todayNewBookingsCount: Number(kpiRow?.today_new_bookings_count ?? 0),
      todayCheckIn: todayCheckInRow,
      todayCheckOut: todayCheckOutRow,
      upcomingReservationsCount: Number(
        kpiRow?.upcoming_reservations_count ?? 0
      ),
      nearestUpcomingCheckIn: upcomingReservations[0]?.check_in ?? null,
      waitingPaymentOrConfirmationCount: Number(
        kpiRow?.waiting_payment_or_confirmation_count ?? 0
      ),
      pendingProofsCount: pendingQueueRes.count ?? pendingProofQueue.length,
      monthlyVerifiedRevenue: Number(kpiRow?.monthly_verified_revenue ?? 0),
      cumulativeVerifiedRevenue: Number(
        kpiRow?.cumulative_verified_revenue ?? 0
      ),
    },
    pendingProofQueue,
    upcomingReservations,
  };
}
