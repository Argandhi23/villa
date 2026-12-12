import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_noStore as noStore } from "next/cache";
import { diffDaysIso } from "@/features/availability/calendar-utils";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import {
  getPublicVillaRooms,
  getPublicVillaSettings,
} from "@/features/villa/queries";
import {
  getMonthBoundaries,
  parseMonthParam,
} from "@/features/schedule/calendar-helpers";
import {
  isScheduleActiveBookingStatus,
  type AdminSchedulePageData,
  type ScheduleActiveBooking,
  type ScheduleBlockedDate,
  type ScheduleSpecialRate,
} from "@/features/schedule/types";
import { DEFAULT_TIMEZONE, getTodayJakartaIso } from "@/lib/format";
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

/**
 * Memuat seluruh data halaman Manajemen Jadwal Villa (`/admin/jadwal`):
 * - Menjalankan lazy hold expiry terlebih dahulu agar hold kedaluwarsa tidak tampak memblokir kalender.
 * - Menggunakan klien cookie sesi `server.ts` agar RLS Admin selalu aktif.
 */
export async function getAdminSchedulePageData(
  supabase: SupabaseClient<Database>,
  monthParam?: string
): Promise<AdminSchedulePageData> {
  noStore();

  const [, cachedSettings, cachedRooms] = await Promise.all([
    triggerLazyHoldExpiry(supabase),
    getPublicVillaSettings(),
    getPublicVillaRooms(),
  ]);

  if (!cachedSettings) {
    throw new Error("Pengaturan Villa belum tersedia.");
  }

  const timeZone = cachedSettings.timezone?.trim() || DEFAULT_TIMEZONE;
  const todayIso = getTodayIsoInTimeZone(timeZone);
  const yearMonth = parseMonthParam(monthParam, todayIso);
  const { monthStartIso, monthEndIso } = getMonthBoundaries(yearMonth);

  // Interval [check_in, check_out) menyentuh bulan ini bila:
  // check_in <= monthEndIso DAN check_out >= monthStartIso (termasuk info check-out di tanggal 1)
  const [bookingsRes, blockedRes, specialRatesRes] = await Promise.all([
    supabase
      .from("bookings")
      .select(
        "id, booking_code, customer_id, room_id, room_name_snapshot, room_unit_id, room_unit_label_snapshot, guest_name, guest_whatsapp, check_in, check_out, nights_count, guest_count, status, hold_expires_at, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, payments(payment_type, status, amount)"
      )
      .in("status", ["awaiting_payment", "awaiting_confirmation", "confirmed"])
      .lte("check_in", monthEndIso)
      .gte("check_out", monthStartIso)
      .order("check_in", { ascending: true }),
    supabase
      .from("blocked_dates")
      .select("id, room_id, room_unit_id, start_date, end_date, reason, created_at")
      .order("start_date", { ascending: true })
      .limit(500),
    supabase
      .from("special_rates")
      .select("id, room_id, rate_date, nightly_price, label, updated_at")
      .order("rate_date", { ascending: true })
      .limit(500),
  ]);

  if (bookingsRes.error) {
    throw new Error(
      `Gagal memuat daftar pemesanan kalender: ${bookingsRes.error.message}`
    );
  }
  if (blockedRes.error) {
    throw new Error(
      `Gagal memuat daftar blokir tanggal: ${blockedRes.error.message}`
    );
  }
  if (specialRatesRes.error) {
    throw new Error(
      `Gagal memuat daftar tarif khusus: ${specialRatesRes.error.message}`
    );
  }

  const monthBookings: ScheduleActiveBooking[] = (bookingsRes.data ?? []).flatMap(
    (row) => {
      if (!isScheduleActiveBookingStatus(row.status)) {
        return [];
      }

      const subtotalAmount = Number(row.subtotal_amount);
      const discountAmount = Number(row.discount_amount);
      const extraChargeAmount = Number(row.extra_charge_amount);
      const totalAmount =
        row.total_amount !== null
          ? Number(row.total_amount)
          : subtotalAmount - discountAmount + extraChargeAmount;
      const dpAmount = Number(row.dp_amount);

      const payments = (row.payments ?? []).map((payment) => ({
        payment_type: payment.payment_type as PaymentType,
        status: payment.status as PaymentStatus,
        amount: Number(payment.amount),
      }));

      const paymentSummary = calculateBookingPaymentSummary({
        totalAmount,
        dpAmount,
        bookingStatus: row.status,
        payments,
      });

      return [
        {
          id: row.id,
          booking_code: row.booking_code,
          customer_id: row.customer_id,
          room_id: row.room_id,
          room_name_snapshot: row.room_name_snapshot,
          room_unit_id: row.room_unit_id,
          room_unit_label_snapshot: row.room_unit_label_snapshot,
          guest_name: row.guest_name,
          guest_whatsapp: row.guest_whatsapp,
          check_in: row.check_in,
          check_out: row.check_out,
          nights_count: Number(row.nights_count),
          guest_count: Number(row.guest_count),
          status: row.status,
          total_amount: totalAmount,
          dp_amount: dpAmount,
          hold_expires_at: row.hold_expires_at,
          payment_summary: paymentSummary,
        },
      ];
    }
  );

  const blockedDates: ScheduleBlockedDate[] = (blockedRes.data ?? []).map(
    (row) => ({
      id: row.id,
      room_id: row.room_id ?? null,
      room_unit_id: row.room_unit_id ?? null,
      start_date: row.start_date,
      end_date: row.end_date,
      nights_count: Math.max(1, diffDaysIso(row.start_date, row.end_date)),
      reason: row.reason,
      created_at: row.created_at,
    })
  );

  const specialRates: ScheduleSpecialRate[] = (specialRatesRes.data ?? []).map(
    (row) => ({
      id: row.id,
      room_id: row.room_id ?? null,
      rate_date: row.rate_date,
      nightly_price: Number(row.nightly_price),
      label: row.label,
      updated_at: row.updated_at,
    })
  );

  return {
    year: yearMonth.year,
    month: yearMonth.month,
    todayIso,
    villa: {
      name: cachedSettings.name,
      timezone: timeZone,
      weekday_price: Number(cachedSettings.weekday_price),
      weekend_price: Number(cachedSettings.weekend_price),
      weekend_nights: (cachedSettings.weekend_nights ?? [5, 6]).map(Number),
      check_in_time: cachedSettings.check_in_time,
      check_out_time: cachedSettings.check_out_time,
    },
    rooms: cachedRooms,
    monthBookings,
    blockedDates,
    specialRates,
  };
}
