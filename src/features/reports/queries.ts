import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_noStore as noStore } from "next/cache";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import type {
  FinancialReportData,
  FinancialReportSummary,
  ReportBookingRow,
  ReportPaymentRow,
} from "@/features/reports/types";
import { DEFAULT_TIMEZONE, getTodayJakartaIso } from "@/lib/format";
import { calculateBookingPaymentSummary } from "@/lib/pricing";
import type { PaymentStatus, PaymentType } from "@/types/action";
import type { Database } from "@/types/database";

export async function getReportTodayAndTimezone(
  supabase: SupabaseClient<Database>
): Promise<{ todayIso: string; timeZone: string }> {
  noStore();

  const { data } = await supabase
    .from("villa_settings")
    .select("timezone")
    .eq("id", 1)
    .maybeSingle();

  const timeZone = data?.timezone?.trim() || DEFAULT_TIMEZONE;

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
      return { todayIso: `${year}-${month}-${day}`, timeZone };
    }
  } catch {
    // Fallback Asia/Jakarta
  }

  return { todayIso: getTodayJakartaIso(), timeZone };
}

/**
 * Memuat laporan pemesanan & pendapatan menggunakan RPC atomik `get_financial_report`
 * serta rincian pemesanan & transaksi pembayaran periode terkait via `server.ts` (RLS aktif).
 */
export async function getFinancialReportData(
  supabase: SupabaseClient<Database>,
  params: { from: string; to: string }
): Promise<FinancialReportData> {
  noStore();

  await triggerLazyHoldExpiry(supabase);

  const [reportRpcRes, bookingsRes, paymentsRes, settingsRes] =
    await Promise.all([
      supabase.rpc("get_financial_report", {
        p_start: params.from,
        p_end: params.to,
      }),
      supabase
        .from("bookings")
        .select(
          "id, booking_code, guest_name, guest_whatsapp, check_in, check_out, nights_count, guest_count, status, source, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, payments(payment_type, status, amount)"
        )
        .in("status", ["confirmed", "completed"])
        .gte("check_in", params.from)
        .lte("check_in", params.to)
        .order("check_in", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("payments")
        .select(
          "id, booking_id, payment_type, payment_method, payment_date, amount, admin_notes, verified_at, bookings!inner(booking_code, guest_name, status)"
        )
        .eq("status", "verified")
        .gte("payment_date", params.from)
        .lte("payment_date", params.to)
        .order("payment_date", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("villa_settings")
        .select("name, address, timezone")
        .eq("id", 1)
        .maybeSingle(),
    ]);

  if (reportRpcRes.error) {
    throw new Error(
      `Gagal menghitung ringkasan laporan keuangan: ${reportRpcRes.error.message}`
    );
  }

  const rpcRow = Array.isArray(reportRpcRes.data)
    ? reportRpcRes.data[0]
    : null;
  if (!rpcRow) {
    throw new Error("RPC get_financial_report tidak mengembalikan data.");
  }

  if (bookingsRes.error) {
    throw new Error(
      `Gagal memuat rincian pemesanan periode laporan: ${bookingsRes.error.message}`
    );
  }

  if (paymentsRes.error) {
    throw new Error(
      `Gagal memuat rincian pembayaran periode laporan: ${paymentsRes.error.message}`
    );
  }

  const summary: FinancialReportSummary = {
    period_start: rpcRow.period_start,
    period_end: rpcRow.period_end,
    total_period_nights: Number(rpcRow.total_period_nights),
    verified_inflow: Number(rpcRow.verified_inflow),
    verified_refund: Number(rpcRow.verified_refund),
    verified_cash_received: Number(rpcRow.verified_cash_received),
    booking_count: Number(rpcRow.booking_count),
    gross_booking_value: Number(rpcRow.gross_booking_value),
    occupied_nights: Number(rpcRow.occupied_nights),
    occupancy_rate: Number(rpcRow.occupancy_rate),
    outstanding_balance: Number(rpcRow.outstanding_balance),
  };

  const bookings: ReportBookingRow[] = (bookingsRes.data ?? []).map((row) => {
    const subtotalAmount = Number(row.subtotal_amount);
    const discountAmount = Number(row.discount_amount);
    const extraChargeAmount = Number(row.extra_charge_amount);
    const totalAmount =
      row.total_amount !== null
        ? Number(row.total_amount)
        : subtotalAmount - discountAmount + extraChargeAmount;
    const dpAmount = Number(row.dp_amount);

    const paymentSummary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: row.status,
      payments: (row.payments ?? []).map((payment) => ({
        payment_type: payment.payment_type as PaymentType,
        status: payment.status as PaymentStatus,
        amount: Number(payment.amount),
      })),
    });

    return {
      id: row.id,
      booking_code: row.booking_code,
      guest_name: row.guest_name,
      guest_whatsapp: row.guest_whatsapp,
      check_in: row.check_in,
      check_out: row.check_out,
      nights_count: Number(row.nights_count),
      guest_count: Number(row.guest_count),
      status: row.status,
      source: row.source === "admin_manual" ? "admin_manual" : "website",
      subtotal_amount: subtotalAmount,
      discount_amount: discountAmount,
      extra_charge_amount: extraChargeAmount,
      total_amount: totalAmount,
      dp_amount: dpAmount,
      net_paid_amount: paymentSummary.net_paid_amount,
      remaining_amount: paymentSummary.remaining_amount,
      overpaid_amount: paymentSummary.overpaid_amount,
      payment_badge: paymentSummary.payment_badge,
    };
  });

  const payments: ReportPaymentRow[] = (paymentsRes.data ?? []).map((row) => {
    const bookingRel = Array.isArray(row.bookings)
      ? row.bookings[0]
      : row.bookings;
    const amount = Number(row.amount);
    const signedAmount = row.payment_type === "refund" ? -amount : amount;

    return {
      id: row.id,
      booking_id: row.booking_id,
      booking_code: bookingRel.booking_code,
      guest_name: bookingRel.guest_name,
      booking_status: bookingRel.status,
      payment_type: row.payment_type,
      payment_method: row.payment_method,
      payment_date: row.payment_date,
      amount,
      signed_amount: signedAmount,
      admin_notes: row.admin_notes,
      verified_at: row.verified_at,
    };
  });

  return {
    villaName: settingsRes.data?.name?.trim() || "Villa Pondok Rummi",
    villaAddress: settingsRes.data?.address?.trim() || "",
    timeZone: settingsRes.data?.timezone?.trim() || DEFAULT_TIMEZONE,
    generatedAtIso: new Date().toISOString(),
    summary,
    bookings,
    payments,
  };
}
