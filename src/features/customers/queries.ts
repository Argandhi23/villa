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
import { getPublicVillaSettings } from "@/features/villa/queries";
import { DEFAULT_TIMEZONE } from "@/lib/format";
import { calculateBookingPaymentSummary } from "@/lib/pricing";
import type { PaymentStatus, PaymentType } from "@/types/action";
import type { Database } from "@/types/database";

/**
 * Mengambil direktori pelanggan Admin dalam 1 query embedded (`customers` + `bookings` + `payments`)
 * menggunakan `server.ts` (RLS aktif) + nama villa dari `unstable_cache`.
 */
export async function getAdminCustomerList(
  supabase: SupabaseClient<Database>,
  filters: AdminCustomerListFilters
): Promise<AdminCustomerListResult> {
  noStore();

  const pageSize = Math.max(1, Math.min(50, filters.pageSize));
  const page = Math.max(1, filters.page);
  const rangeStart = (page - 1) * pageSize;
  const rangeEnd = rangeStart + pageSize - 1;

  let query = supabase
    .from("customers")
    .select(
      "id, full_name, whatsapp_number, email, address, internal_notes, created_at, updated_at, bookings(id, status, payments(payment_type, status, amount))",
      { count: "exact" }
    )
    .order("updated_at", { ascending: false });

  const orClauses = buildCustomerSearchOrClauses(filters.q);
  if (orClauses.length > 0) {
    query = query.or(orClauses.join(","));
  }

  const [customersRes, cachedSettings] = await Promise.all([
    query.range(rangeStart, rangeEnd),
    getPublicVillaSettings(),
  ]);

  if (customersRes.error) {
    throw new Error(
      `Gagal memuat daftar pelanggan: ${customersRes.error.message}`
    );
  }

  const totalCount = customersRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const villaName = cachedSettings?.name?.trim() || "Villa Pondok Rumi";

  const items: AdminCustomerListItem[] = (customersRes.data ?? []).map((row) => {
    const bookings = Array.isArray(row.bookings) ? row.bookings : [];
    let activeOrCompletedCount = 0;
    const allPayments: Array<{
      payment_type: PaymentType;
      status: PaymentStatus;
      amount: number;
    }> = [];

    for (const booking of bookings) {
      if (
        booking.status === "confirmed" ||
        booking.status === "completed" ||
        booking.status === "awaiting_confirmation" ||
        booking.status === "awaiting_payment"
      ) {
        activeOrCompletedCount += 1;
      }

      for (const payment of booking.payments ?? []) {
        allPayments.push({
          payment_type: payment.payment_type as PaymentType,
          status: payment.status as PaymentStatus,
          amount: Number(payment.amount),
        });
      }
    }

    return {
      id: row.id,
      full_name: row.full_name,
      whatsapp_number: row.whatsapp_number,
      email: row.email,
      address: row.address,
      internal_notes: row.internal_notes,
      created_at: row.created_at,
      updated_at: row.updated_at,
      booking_count: bookings.length,
      active_or_completed_count: activeOrCompletedCount,
      verified_spend: calculateVerifiedCustomerSpend(allPayments),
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
 * menggunakan `server.ts` (RLS Admin aktif) secara paralel penuh.
 */
export async function getAdminCustomerDetail(
  supabase: SupabaseClient<Database>,
  customerId: string
): Promise<AdminCustomerDetail | null> {
  noStore();

  if (!z.uuid().safeParse(customerId).success) {
    return null;
  }

  const [customerRes, bookingsRes, cachedSettings] = await Promise.all([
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
        "id, booking_code, room_name_snapshot, room_unit_label_snapshot, check_in, check_out, nights_count, guest_count, status, source, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount, created_at, payments(payment_type, status, amount)"
      )
      .eq("customer_id", customerId)
      .order("check_in", { ascending: false })
      .order("created_at", { ascending: false }),
    getPublicVillaSettings(),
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
      room_name_snapshot: row.room_name_snapshot,
      room_unit_label_snapshot: row.room_unit_label_snapshot,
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
    villaName: cachedSettings?.name?.trim() || "Villa Pondok Rumi",
    timeZone: cachedSettings?.timezone?.trim() || DEFAULT_TIMEZONE,
    booking_count: bookings.length,
    verified_spend: verifiedSpend,
    latest_check_in: latestCheckIn,
    bookings,
  };
}
