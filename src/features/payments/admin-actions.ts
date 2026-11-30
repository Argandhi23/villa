"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mapAdminBookingRpcError } from "@/features/booking/admin-rpc-errors";
import { getAdminPaymentBookingOptions } from "@/features/payments/admin-queries";
import type { AdminBookingPickerOption } from "@/features/payments/admin-types";
import { triggerLazyHoldExpiry } from "@/features/payments/lookup-service";
import {
  adminPaymentManualRecordSchema,
  adminPaymentRejectSchema,
  adminPaymentVerifySchema,
  type AdminPaymentManualRecordInput,
  type AdminPaymentRejectInput,
  type AdminPaymentVerifyInput,
} from "@/features/payments/admin-schemas";
import { requireAdminForAction } from "@/lib/auth";
import { calculateBookingPaymentSummary } from "@/lib/pricing";
import {
  actionErr,
  actionOk,
  type ActionResult,
  type BookingStatus,
} from "@/types/action";

function extractZodFieldErrors(error: z.ZodError): {
  firstMessage: string;
  fieldErrors: Record<string, string[]>;
} {
  const flattened = z.flattenError(error);
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }
  const firstMessage =
    Object.values(fieldErrors)[0]?.[0] ??
    "Mohon periksa kembali data yang dimasukkan.";
  return { firstMessage, fieldErrors };
}

function revalidatePaymentRoutes(bookingId?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/pemesanan");
  revalidatePath("/admin/laporan");
  if (bookingId) {
    revalidatePath(`/admin/pemesanan/${bookingId}`);
  }
  revalidatePath("/booking");
  revalidatePath("/cek-pesanan");
}

/**
 * Memuat daftar opsi pemesanan secara on-demand untuk dialog "+ Catat Pembayaran Manual"
 * agar halaman buku besar pembayaran tetap cepat pada setiap filter & paginasi.
 */
export async function fetchAdminPaymentBookingOptionsAction(): Promise<
  ActionResult<AdminBookingPickerOption[]>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const options = await getAdminPaymentBookingOptions(guard.supabase);
    return actionOk(options);
  } catch (err) {
    return actionErr(
      "INTERNAL_ERROR",
      err instanceof Error
        ? err.message
        : "Gagal memuat daftar pemesanan untuk pencatatan pembayaran."
    );
  }
}

/**
 * Memverifikasi bukti pembayaran tamu via RPC atomik `verify_payment`.
 * Wajib menggunakan `requireAdminForAction()` + `server.ts` (RLS Admin aktif).
 */
export async function verifyAdminPaymentAction(
  rawInput: AdminPaymentVerifyInput
): Promise<
  ActionResult<{
    payment_id: string;
    booking_id: string;
    booking_status: BookingStatus;
    verified_amount: number;
    net_paid_amount: number;
    remaining_amount: number;
    overpaid_amount: number;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminPaymentVerifySchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase.rpc("verify_payment", {
      p_payment_id: parsed.data.paymentId,
      p_verified_amount: parsed.data.verifiedAmount,
      p_payment_method: parsed.data.paymentMethod,
      p_admin_notes: parsed.data.adminNotes || undefined,
    });

    if (error) {
      return mapAdminBookingRpcError(error);
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return actionErr(
        "INTERNAL_ERROR",
        "Verifikasi pembayaran tidak menghasilkan data terbaru."
      );
    }

    revalidatePaymentRoutes(row.booking_id);

    return actionOk({
      payment_id: row.payment_id,
      booking_id: row.booking_id,
      booking_status: row.booking_status,
      verified_amount: Number(row.verified_amount),
      net_paid_amount: Number(row.net_paid_amount),
      remaining_amount: Number(row.remaining_amount),
      overpaid_amount: Number(row.overpaid_amount),
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memverifikasi pembayaran. Silakan coba kembali."
    );
  }
}

/**
 * Menolak bukti pembayaran tamu via RPC atomik `reject_payment` (alasan wajib).
 * Jika tidak ada bukti pending lain, booking `awaiting_confirmation` otomatis kembali
 * ke `awaiting_payment` dengan `hold_expires_at` yang diperbarui.
 */
export async function rejectAdminPaymentAction(
  rawInput: AdminPaymentRejectInput
): Promise<
  ActionResult<{
    payment_id: string;
    booking_id: string;
    booking_status: BookingStatus;
    hold_expires_at: string | null;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminPaymentRejectSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase.rpc("reject_payment", {
      p_payment_id: parsed.data.paymentId,
      p_rejection_reason: parsed.data.rejectionReason,
    });

    if (error) {
      return mapAdminBookingRpcError(error);
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return actionErr(
        "INTERNAL_ERROR",
        "Penolakan pembayaran tidak menghasilkan data terbaru."
      );
    }

    revalidatePaymentRoutes(row.booking_id);

    return actionOk({
      payment_id: row.payment_id,
      booking_id: row.booking_id,
      booking_status: row.booking_status,
      hold_expires_at: row.hold_expires_at,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menolak bukti pembayaran. Silakan coba kembali."
    );
  }
}

/**
 * Mencatat pembayaran manual atau pengembalian dana (refund) terverifikasi
 * langsung dari halaman Manajemen Pembayaran menggunakan `server.ts` (RLS aktif).
 * Mengonfirmasi pesanan secara otomatis apabila `net_paid_amount >= dp_amount`.
 */
export async function recordManualPaymentAction(
  rawInput: AdminPaymentManualRecordInput
): Promise<
  ActionResult<{
    payment_id: string;
    booking_id: string;
    booking_status: BookingStatus;
    net_paid_amount: number;
    remaining_amount: number;
    overpaid_amount: number;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminPaymentManualRecordSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    await triggerLazyHoldExpiry(guard.supabase, { force: true });

    const { data: booking, error: fetchError } = await guard.supabase
      .from("bookings")
      .select(
        "id, status, dp_amount, subtotal_amount, discount_amount, extra_charge_amount, total_amount, confirmed_at"
      )
      .eq("id", parsed.data.bookingId)
      .maybeSingle();

    if (fetchError) {
      return mapAdminBookingRpcError(fetchError);
    }

    if (!booking) {
      return actionErr("NOT_FOUND", "Data pemesanan tidak ditemukan.");
    }

    if (
      parsed.data.paymentType !== "refund" &&
      (booking.status === "cancelled" || booking.status === "expired")
    ) {
      return actionErr(
        "VALIDATION_ERROR",
        "Tidak dapat mencatat kas masuk pada pesanan yang sudah dibatalkan atau kedaluwarsa."
      );
    }

    const nowIso = new Date().toISOString();
    const { data: insertedPayment, error: insertError } = await guard.supabase
      .from("payments")
      .insert({
        booking_id: booking.id,
        payment_type: parsed.data.paymentType,
        status: "verified",
        amount: parsed.data.amount,
        payment_method: parsed.data.paymentMethod,
        payment_date: parsed.data.paymentDate,
        admin_notes: parsed.data.adminNotes || null,
        verified_by: guard.admin.userId,
        verified_at: nowIso,
      })
      .select("id")
      .single();

    if (insertError || !insertedPayment) {
      return mapAdminBookingRpcError(insertError);
    }

    const { data: allPayments, error: paymentsError } = await guard.supabase
      .from("payments")
      .select("payment_type, status, amount")
      .eq("booking_id", booking.id);

    if (paymentsError) {
      return mapAdminBookingRpcError(paymentsError);
    }

    const totalAmount =
      booking.total_amount !== null
        ? Number(booking.total_amount)
        : Number(booking.subtotal_amount) -
          Number(booking.discount_amount) +
          Number(booking.extra_charge_amount);
    const dpAmount = Number(booking.dp_amount);

    const preliminarySummary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: booking.status,
      payments: (allPayments ?? []).map((payment) => ({
        payment_type: payment.payment_type,
        status: payment.status,
        amount: Number(payment.amount),
      })),
    });

    let nextBookingStatus: BookingStatus = booking.status;

    if (
      (booking.status === "awaiting_payment" ||
        booking.status === "awaiting_confirmation") &&
      preliminarySummary.net_paid_amount >= dpAmount
    ) {
      const { error: confirmError } = await guard.supabase
        .from("bookings")
        .update({
          status: "confirmed",
          confirmed_at: booking.confirmed_at ?? nowIso,
          hold_expires_at: null,
        })
        .eq("id", booking.id);

      if (!confirmError) {
        nextBookingStatus = "confirmed";
      }
    }

    const finalSummary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: nextBookingStatus,
      payments: (allPayments ?? []).map((payment) => ({
        payment_type: payment.payment_type,
        status: payment.status,
        amount: Number(payment.amount),
      })),
    });

    revalidatePaymentRoutes(booking.id);

    return actionOk({
      payment_id: insertedPayment.id,
      booking_id: booking.id,
      booking_status: nextBookingStatus,
      net_paid_amount: finalSummary.net_paid_amount,
      remaining_amount: finalSummary.remaining_amount,
      overpaid_amount: finalSummary.overpaid_amount,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat mencatat pembayaran manual. Silakan coba kembali."
    );
  }
}
