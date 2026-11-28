import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_noStore as noStore } from "next/cache";
import { z } from "zod";
import {
  buildCustomerSearchOrClauses,
  calculateVerifiedCustomerSpend,
} from "@/features/customers/helpers";
import type {
  AdminCustomerBookingHistoryItem,
  AdminCustomerDetail,
  AdminCustomerListFilters,
  AdminCustomerListItem,
  AdminCustomerListResult,
} from "@/features/customers/types";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import { DEFAULT_TIMEZONE } from "@/lib/format";
import { calculateBookingPaymentSummary } from "@/lib/pricing";
import type { PaymentStatus, PaymentType } from "@/types/action";
import type { Database } from "@/types/database";

/**
 * Mengambil direktori pelanggan Admin dengan pencarian nama/WA (termasuk 08... -> 628...),
 * pagination, jumlah booking, dan total belanja terverifikasi menggunakan `server.ts` (RLS aktif).
 */
export async function getAdminCustomerList(
  supabase: SupabaseClient<Database>,
  filters: AdminCustomerListFilters
): Promise<AdminCustomerListResult> {
  noStore();

  await triggerLazyHoldExpiry(supabase);

  const pageSize = Math.max(1, Math.min(50, filters.pageSize));
  const page = Math.max(1, filters.page);
  const rangeStart = (page - 1) * pageSize;
  const rangeEnd = rangeStart + pageSize - 1;

  let query = supabase
    .from("customers")
    .select(
      "id, full_name, whatsapp_number, email, address, internal_notes, created_at, updated_at",
      { count: "exact" }
    )
    .order("updated_at", { ascending: false });

  const orClauses = buildCustomerSearchOrClauses(filters.q);
  if (orClauses.length > 0) {
    query = query.or(orClauses.join(","));
  }

  const [customersRes, settingsRes] = await Promise.all([
    query.range(rangeStart, rangeEnd),
    supabase
      .from("villa_settings")
      .select("name")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (customersRes.error) {
    throw new Error(
      `Gagal memuat daftar pelanggan: ${customersRes.error.message}`
    );
  }

  const customerRows = customersRes.data ?? [];
  const customerIds = customerRows.map((c) => c.id);

  // Agregasi booking_count & verified_spend (inflow terverifikasi dikurangi refund terverifikasi)
  const statsByCustomer = new Map<
    string,
    {
      bookingCount: number;
      activeOrCompletedCount: number;
      payments: Array<{
        payment_type: PaymentType;
        status: PaymentStatus;
        amount: number;
      }>;
    }
  >();

  if (customerIds.length > 0) {
    const bookingsRes = await supabase
      .from("bookings")
      .select("id, customer_id, status, payments(payment_type, status, amount)")
      .in("customer_id", customerIds);

    if (bookingsRes.error) {
      throw new Error(
        `Gagal memuat ringkasan pemesanan pelanggan: ${bookingsRes.error.message}`
      );
    }

    for (const booking of bookingsRes.data ?? []) {
      const current = statsByCustomer.get(booking.customer_id) ?? {
        bookingCount: 0,
        activeOrCompletedCount: 0,
        payments: [],
      };

      current.bookingCount += 1;
      if (
        booking.status === "confirmed" ||
        booking.status === "completed" ||
        booking.status === "awaiting_confirmation" ||
        booking.status === "awaiting_payment"
      ) {
        current.activeOrCompletedCount += 1;
      }

      for (const payment of booking.payments ?? []) {
        current.payments.push({
          payment_type: payment.payment_type as PaymentType,
          status: payment.status as PaymentStatus,
          amount: Number(payment.amount),
        });
      }

      statsByCustomer.set(booking.customer_id, current);
    }
  }

  const totalCount = customersRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const villaName = settingsRes.data?.name?.trim() || "Villa Pondok Rummi";

  const items: AdminCustomerListItem[] = customerRows.map((row) => {
    const stats = statsByCustomer.get(row.id);
    const verifiedSpend = stats
      ? calculateVerifiedCustomerSpend(stats.payments)
      : 0;

    return {
      id: row.id,
      full_name: row.full_name,
      whatsapp_number: row.whatsapp_number,
      email: row.email,
      address: row.address,
      internal_notes: row.internal_notes,
      created_at: row.created_at,
      updated_at: row.updated_at,
      booking_count: stats?.bookingCount ?? 0,
      active_or_completed_count: stats?.activeOrCompletedCount ?? 0,
      verified_spend: verifiedSpend,
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages,
    villaName,
  };
}

/**
 * Mengambil detail satu pelanggan beserta seluruh riwayat pemesanan & ringkasan pembayaran
 * menggunakan `server.ts` (RLS Admin aktif).
 */
export async function getAdminCustomerDetail(
  supabase: SupabaseClient<Database>,
  customerId: string
): Promise<AdminCustomerDetail | null> {
  noStore();

  if (!z.uuid().safeParse(customerId).success) {
    return null;
  }

  await triggerLazyHoldExpiry(supabase);

  const [customerRes, bookingsRes, settingsRes] = await Promise.all([
    supabase
      .from("customers")
      .select(
        "id, full_name, whatsapp_number, email, address, internal_notes, created_at, updated_at"
      )
      .eq("id", customerId)
      .maybeSingle(),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, check_in, check_out, nights_count, guest_count, status, source, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, created_at, payments(payment_type, status, amount)"
      )
      .eq("customer_id", customerId)
      .order("check_in", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("villa_settings")
      .select("name, timezone")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (customerRes.error) {
    throw new Error(
      `Gagal memuat detail pelanggan: ${customerRes.error.message}`
    );
  }

  if (!customerRes.data) {
    return null;
  }

  if (bookingsRes.error) {
    throw new Error(
      `Gagal memuat riwayat pemesanan pelanggan: ${bookingsRes.error.message}`
    );
  }

  const allPayments: Array<{
    payment_type: PaymentType;
    status: PaymentStatus;
    amount: number;
  }> = [];

  const bookings: AdminCustomerBookingHistoryItem[] = (
    bookingsRes.data ?? []
  ).map((row) => {
    const subtotalAmount = Number(row.subtotal_amount);
    const discountAmount = Number(row.discount_amount);
    const extraChargeAmount = Number(row.extra_charge_amount);
    const totalAmount =
      row.total_amount !== null
        ? Number(row.total_amount)
        : subtotalAmount - discountAmount + extraChargeAmount;
    const dpAmount = Number(row.dp_amount);

    const paymentEntries = (row.payments ?? []).map((payment) => {
      const entry = {
        payment_type: payment.payment_type as PaymentType,
        status: payment.status as PaymentStatus,
        amount: Number(payment.amount),
      };
      allPayments.push(entry);
      return entry;
    });

    const paymentSummary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: row.status,
      payments: paymentEntries,
    });

    return {
      id: row.id,
      booking_code: row.booking_code,
      check_in: row.check_in,
      check_out: row.check_out,
      nights_count: Number(row.nights_count),
      guest_count: Number(row.guest_count),
      status: row.status,
      source: row.source === "admin_manual" ? "admin_manual" : "website",
      total_amount: totalAmount,
      dp_amount: dpAmount,
      created_at: row.created_at,
      payment_summary: paymentSummary,
    };
  });

  const verifiedSpend = calculateVerifiedCustomerSpend(allPayments);
  const latestCheckIn = bookings[0]?.check_in ?? null;

  return {
    id: customerRes.data.id,
    full_name: customerRes.data.full_name,
    whatsapp_number: customerRes.data.whatsapp_number,
    email: customerRes.data.email,
    address: customerRes.data.address,
    internal_notes: customerRes.data.internal_notes,
    created_at: customerRes.data.created_at,
    updated_at: customerRes.data.updated_at,
    villaName: settingsRes.data?.name?.trim() || "Villa Pondok Rummi",
    timeZone: settingsRes.data?.timezone?.trim() || DEFAULT_TIMEZONE,
    booking_count: bookings.length,
    verified_spend: verifiedSpend,
    latest_check_in: latestCheckIn,
    bookings,
  };
}
