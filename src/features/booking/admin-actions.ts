"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminManualBookingContext } from "@/features/booking/admin-queries";
import type { AdminBookingPricingContext } from "@/features/booking/admin-types";
import { mapAdminBookingRpcError } from "@/features/booking/admin-rpc-errors";
import {
  adminCreateBookingSchema,
  adminRecordPaymentSchema,
  adminRejectPaymentSchema,
  adminRescheduleBookingSchema,
  adminUpdateAdjustmentsSchema,
  adminUpdateBookingStatusSchema,
  adminUpdateNotesSchema,
  adminVerifyPaymentSchema,
  isValidAdminStatusTransition,
  type AdminCreateBookingInput,
  type AdminRecordPaymentInput,
  type AdminRejectPaymentInput,
  type AdminRescheduleBookingInput,
  type AdminUpdateAdjustmentsInput,
  type AdminUpdateBookingStatusInput,
  type AdminUpdateNotesInput,
  type AdminVerifyPaymentInput,
} from "@/features/booking/admin-schemas";
import { requireAdminForAction } from "@/lib/auth";
import { formatRupiah } from "@/lib/format";
import { normalizeIndonesianPhone } from "@/lib/phone";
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

function revalidateBookingRoutes(
  bookingId?: string,
  options?: { includeLayout?: boolean; includePublic?: boolean }
) {
  const includeLayout = options?.includeLayout ?? true;
  const includePublic = options?.includePublic ?? true;
  if (includeLayout) {
    revalidatePath("/admin", "layout");
  }
  revalidatePath("/admin/pemesanan");
  if (bookingId) {
    revalidatePath(`/admin/pemesanan/${bookingId}`);
  }
  if (includePublic) {
    revalidatePath("/booking");
    revalidatePath("/cek-pesanan");
  }
}

/**
 * Memuat konteks tarif, special_rates, dan daftar pelanggan secara on-demand
 * saat pengelola membuka dialog "+ Booking Manual" agar halaman daftar pemesanan tetap ringan.
 */
export async function fetchAdminManualBookingContextAction(): Promise<
  ActionResult<AdminBookingPricingContext>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const context = await getAdminManualBookingContext(guard.supabase);
    return actionOk(context);
  } catch (err) {
    return actionErr(
      "INTERNAL_ERROR",
      err instanceof Error
        ? err.message
        : "Gagal memuat data referensi booking manual."
    );
  }
}

/**
 * Membuat pemesanan manual dari Panel Admin via RPC atomik `create_admin_booking`.
 * WAJIB menggunakan `requireAdminForAction()` + `server.ts` agar RLS aktif.
 */
export async function createAdminBookingAction(
  rawInput: AdminCreateBookingInput
): Promise<
  ActionResult<{
    id: string;
    booking_code: string;
    status: BookingStatus;
    total_amount: number;
    dp_amount: number;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminCreateBookingSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  const normalizedWhatsapp = normalizeIndonesianPhone(
    parsed.data.guestWhatsapp
  );
  if (!normalizedWhatsapp) {
    return actionErr(
      "VALIDATION_ERROR",
      "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).",
      {
        guestWhatsapp: [
          "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).",
        ],
      }
    );
  }

  try {
    const hasInitialPayment =
      parsed.data.recordInitialPayment && parsed.data.initialPaymentAmount > 0;

    const { data, error } = await guard.supabase.rpc("create_admin_booking", {
      p_check_in: parsed.data.checkIn,
      p_check_out: parsed.data.checkOut,
      p_guest_name: parsed.data.guestName,
      p_guest_whatsapp: normalizedWhatsapp,
      p_guest_email: parsed.data.guestEmail || undefined,
      p_guest_count: parsed.data.guestCount,
      p_special_requests: parsed.data.specialRequests || undefined,
      p_discount_amount: parsed.data.discountAmount,
      p_discount_reason: parsed.data.discountReason || undefined,
      p_extra_charge_amount: parsed.data.extraChargeAmount,
      p_extra_charge_note: parsed.data.extraChargeNote || undefined,
      p_initial_status: parsed.data.initialStatus,
      p_admin_notes: parsed.data.adminNotes || undefined,
      p_initial_payment_amount: hasInitialPayment
        ? parsed.data.initialPaymentAmount
        : undefined,
      p_initial_payment_type: hasInitialPayment
        ? parsed.data.initialPaymentType
        : undefined,
      p_initial_payment_method: hasInitialPayment
        ? parsed.data.initialPaymentMethod
        : undefined,
      p_initial_payment_date:
        hasInitialPayment && parsed.data.initialPaymentDate
          ? parsed.data.initialPaymentDate
          : undefined,
      ...(parsed.data.roomId ? { p_room_id: parsed.data.roomId } : {}),
      ...(parsed.data.roomUnitId
        ? { p_room_unit_id: parsed.data.roomUnitId }
        : {}),
    });

    if (error) {
      return mapAdminBookingRpcError(error);
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return actionErr(
        "INTERNAL_ERROR",
        "Pemesanan manual tidak menghasilkan data. Silakan periksa daftar pemesanan."
      );
    }

    revalidateBookingRoutes(row.id);

    return actionOk({
      id: row.id,
      booking_code: row.booking_code,
      status: row.status,
      total_amount: Number(row.total_amount),
      dp_amount: Number(row.dp_amount),
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat membuat pemesanan manual. Silakan coba kembali."
    );
  }
}

/**
 * Mengubah jadwal menginap (In-Place Reschedule) via RPC atomik `reschedule_booking`.
 * Mendeteksi bentrok tanggal (kecuali booking ini sendiri & blocked_dates)
 * dan mengembalikan `overpaid_amount` bila kas terverifikasi melebihi total baru.
 */
export async function rescheduleBookingAction(
  rawInput: AdminRescheduleBookingInput
): Promise<
  ActionResult<{
    booking_id: string;
    booking_code: string;
    check_in: string;
    check_out: string;
    nights_count: number;
    subtotal_amount: number;
    total_amount: number;
    dp_amount: number;
    net_paid_amount: number;
    remaining_amount: number;
    overpaid_amount: number;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminRescheduleBookingSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase.rpc("reschedule_booking", {
      p_booking_id: parsed.data.bookingId,
      p_new_check_in: parsed.data.newCheckIn,
      p_new_check_out: parsed.data.newCheckOut,
      p_recalculate_price: parsed.data.recalculatePrice,
      p_reason: parsed.data.reason || undefined,
      ...(parsed.data.newRoomId ? { p_new_room_id: parsed.data.newRoomId } : {}),
      ...(parsed.data.newRoomUnitId
        ? { p_new_room_unit_id: parsed.data.newRoomUnitId }
        : {}),
    });

    if (error) {
      return mapAdminBookingRpcError(error);
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return actionErr(
        "INTERNAL_ERROR",
        "Perubahan jadwal tidak menghasilkan data terbaru. Silakan muat ulang halaman."
      );
    }

    revalidateBookingRoutes(parsed.data.bookingId);

    return actionOk({
      booking_id: row.booking_id,
      booking_code: row.booking_code,
      check_in: row.check_in,
      check_out: row.check_out,
      nights_count: Number(row.nights_count),
      subtotal_amount: Number(row.subtotal_amount),
      total_amount: Number(row.total_amount),
      dp_amount: Number(row.dp_amount),
      net_paid_amount: Number(row.net_paid_amount),
      remaining_amount: Number(row.remaining_amount),
      overpaid_amount: Number(row.overpaid_amount),
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menjadwalkan ulang pemesanan. Silakan coba kembali."
    );
  }
}

/**
 * Memperbarui Diskon Negosiasi & Biaya Tambahan pada pemesanan aktif.
 * Menghitung ulang `dp_amount` sesuai rumus domain dan membiarkan kolom
 * GENERATED `total_amount` dihitung otomatis oleh PostgreSQL.
 */
export async function updateBookingAdjustmentsAction(
  rawInput: AdminUpdateAdjustmentsInput
): Promise<
  ActionResult<{
    subtotal_amount: number;
    discount_amount: number;
    extra_charge_amount: number;
    total_amount: number;
    dp_amount: number;
    net_paid_amount: number;
    remaining_amount: number;
    overpaid_amount: number;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminUpdateAdjustmentsSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data: booking, error: fetchError } = await guard.supabase
      .from("bookings")
      .select("id, status, subtotal_amount, dp_percentage_snapshot")
      .eq("id", parsed.data.bookingId)
      .maybeSingle();

    if (fetchError) {
      return mapAdminBookingRpcError(fetchError);
    }

    if (!booking) {
      return actionErr("NOT_FOUND", "Data pemesanan tidak ditemukan.");
    }

    if (booking.status === "cancelled" || booking.status === "expired") {
      return actionErr(
        "VALIDATION_ERROR",
        "Diskon dan biaya tambahan tidak dapat diubah pada pesanan yang sudah dibatalkan atau kedaluwarsa."
      );
    }

    const subtotalAmount = Number(booking.subtotal_amount);
    if (parsed.data.discountAmount > subtotalAmount) {
      return actionErr(
        "VALIDATION_ERROR",
        `Diskon tidak boleh melebihi subtotal malam (${formatRupiah(subtotalAmount)}).`,
        {
          discountAmount: [
            `Diskon maksimal ${formatRupiah(subtotalAmount)} sesuai subtotal malam.`,
          ],
        }
      );
    }

    const dpPercentage = Number(booking.dp_percentage_snapshot);
    const nextDpAmount = Math.round(
      ((subtotalAmount - parsed.data.discountAmount) * dpPercentage) / 100
    );

    const [updateRes, paymentsRes] = await Promise.all([
      guard.supabase
        .from("bookings")
        .update({
          discount_amount: parsed.data.discountAmount,
          discount_reason: parsed.data.discountReason || null,
          extra_charge_amount: parsed.data.extraChargeAmount,
          extra_charge_note: parsed.data.extraChargeNote || null,
          dp_amount: nextDpAmount,
        })
        .eq("id", parsed.data.bookingId)
        .select(
          "status, subtotal_amount, discount_amount, extra_charge_amount, total_amount, dp_amount"
        )
        .single(),
      guard.supabase
        .from("payments")
        .select("payment_type, status, amount")
        .eq("booking_id", parsed.data.bookingId),
    ]);

    const { data: updated, error: updateError } = updateRes;
    if (updateError || !updated) {
      return mapAdminBookingRpcError(updateError);
    }

    const { data: paymentsData, error: paymentsError } = paymentsRes;
    if (paymentsError) {
      return mapAdminBookingRpcError(paymentsError);
    }

    const updatedTotal =
      updated.total_amount !== null
        ? Number(updated.total_amount)
        : Number(updated.subtotal_amount) -
          Number(updated.discount_amount) +
          Number(updated.extra_charge_amount);

    const summary = calculateBookingPaymentSummary({
      totalAmount: updatedTotal,
      dpAmount: Number(updated.dp_amount),
      bookingStatus: updated.status,
      payments: (paymentsData ?? []).map((p) => ({
        payment_type: p.payment_type,
        status: p.status,
        amount: Number(p.amount),
      })),
    });

    revalidateBookingRoutes(parsed.data.bookingId, {
      includeLayout: false,
      includePublic: false,
    });

    return actionOk({
      subtotal_amount: Number(updated.subtotal_amount),
      discount_amount: Number(updated.discount_amount),
      extra_charge_amount: Number(updated.extra_charge_amount),
      total_amount: updatedTotal,
      dp_amount: Number(updated.dp_amount),
      net_paid_amount: summary.net_paid_amount,
      remaining_amount: summary.remaining_amount,
      overpaid_amount: summary.overpaid_amount,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menyimpan perubahan diskon dan biaya tambahan."
    );
  }
}

/**
 * Mengubah status pemesanan (Konfirmasi Manual, Tandai Selesai, Batalkan dengan alasan).
 */
export async function updateBookingStatusAction(
  rawInput: AdminUpdateBookingStatusInput
): Promise<ActionResult<{ booking_id: string; status: BookingStatus }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminUpdateBookingStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data: currentBooking, error: fetchError } = await guard.supabase
      .from("bookings")
      .select("id, status, confirmed_at")
      .eq("id", parsed.data.bookingId)
      .maybeSingle();

    if (fetchError) {
      return mapAdminBookingRpcError(fetchError);
    }

    if (!currentBooking) {
      return actionErr("NOT_FOUND", "Data pemesanan tidak ditemukan.");
    }

    if (
      !isValidAdminStatusTransition(
        currentBooking.status,
        parsed.data.targetStatus
      )
    ) {
      return actionErr(
        "VALIDATION_ERROR",
        "Perubahan status tidak diizinkan untuk status pemesanan saat ini."
      );
    }

    const nowIso = new Date().toISOString();
    const updatePayload: {
      status: BookingStatus;
      hold_expires_at?: null;
      confirmed_at?: string;
      completed_at?: string;
      cancelled_at?: string;
      cancellation_reason?: string | null;
    } = {
      status: parsed.data.targetStatus,
    };

    if (parsed.data.targetStatus === "confirmed") {
      updatePayload.hold_expires_at = null;
      updatePayload.confirmed_at = currentBooking.confirmed_at ?? nowIso;
    } else if (parsed.data.targetStatus === "completed") {
      updatePayload.completed_at = nowIso;
    } else if (parsed.data.targetStatus === "cancelled") {
      updatePayload.hold_expires_at = null;
      updatePayload.cancelled_at = nowIso;
      updatePayload.cancellation_reason =
        parsed.data.cancellationReason || null;
    }

    const { data: updated, error: updateError } = await guard.supabase
      .from("bookings")
      .update(updatePayload)
      .eq("id", parsed.data.bookingId)
      .select("id, status")
      .single();

    if (updateError || !updated) {
      return mapAdminBookingRpcError(updateError);
    }

    revalidateBookingRoutes(parsed.data.bookingId);

    return actionOk({
      booking_id: updated.id,
      status: updated.status,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memperbarui status pemesanan."
    );
  }
}

/**
 * Memperbarui catatan internal pengelola pada sebuah pemesanan.
 */
export async function updateBookingAdminNotesAction(
  rawInput: AdminUpdateNotesInput
): Promise<ActionResult<{ admin_notes: string | null }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminUpdateNotesSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const cleanNotes = parsed.data.adminNotes || null;
    const { error } = await guard.supabase
      .from("bookings")
      .update({ admin_notes: cleanNotes })
      .eq("id", parsed.data.bookingId);

    if (error) {
      return mapAdminBookingRpcError(error);
    }

    revalidateBookingRoutes(parsed.data.bookingId, {
      includeLayout: false,
      includePublic: false,
    });
    return actionOk({ admin_notes: cleanNotes });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Gagal menyimpan catatan internal pengelola."
    );
  }
}

/**
 * Memverifikasi bukti transfer tamu via RPC atomik `verify_payment`.
 * Mendukung koreksi nominal & metode aktual dari struk dan auto-confirm booking
 * apabila total terverifikasi mencapai minimal DP.
 */
export async function verifyPaymentAction(
  rawInput: AdminVerifyPaymentInput
): Promise<
  ActionResult<{
    payment_id: string;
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

  const parsed = adminVerifyPaymentSchema.safeParse(rawInput);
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

    revalidateBookingRoutes(parsed.data.bookingId);

    return actionOk({
      payment_id: row.payment_id,
      booking_status: row.booking_status,
      verified_amount: Number(row.verified_amount),
      net_paid_amount: Number(row.net_paid_amount),
      remaining_amount: Number(row.remaining_amount),
      overpaid_amount: Number(row.overpaid_amount),
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memverifikasi pembayaran."
    );
  }
}

/**
 * Menolak bukti transfer tamu via RPC atomik `reject_payment` (wajib alasan).
 * Bila tidak ada bukti pending lain, booking kembali ke `awaiting_payment`
 * dengan batas waktu hold yang diperbarui.
 */
export async function rejectPaymentAction(
  rawInput: AdminRejectPaymentInput
): Promise<
  ActionResult<{
    payment_id: string;
    booking_status: BookingStatus;
    hold_expires_at: string | null;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminRejectPaymentSchema.safeParse(rawInput);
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

    revalidateBookingRoutes(parsed.data.bookingId);

    return actionOk({
      payment_id: row.payment_id,
      booking_status: row.booking_status,
      hold_expires_at: row.hold_expires_at,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menolak bukti pembayaran."
    );
  }
}

/**
 * Mencatat pembayaran manual atau pengembalian dana (refund) terverifikasi
 * langsung dari halaman Detail Pemesanan menggunakan `server.ts` (RLS aktif).
 */
export async function recordAdminPaymentAction(
  rawInput: AdminRecordPaymentInput
): Promise<
  ActionResult<{
    payment_id: string;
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

  const parsed = adminRecordPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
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
        "Tidak dapat mencatat kas masuk pada pesanan yang dibatalkan atau kedaluwarsa."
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

    let nextBookingStatus: BookingStatus = booking.status;
    const preliminarySummary = calculateBookingPaymentSummary({
      totalAmount,
      dpAmount,
      bookingStatus: booking.status,
      payments: (allPayments ?? []).map((p) => ({
        payment_type: p.payment_type,
        status: p.status,
        amount: Number(p.amount),
      })),
    });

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
      payments: (allPayments ?? []).map((p) => ({
        payment_type: p.payment_type,
        status: p.status,
        amount: Number(p.amount),
      })),
    });

    revalidateBookingRoutes(booking.id);

    return actionOk({
      payment_id: insertedPayment.id,
      booking_status: nextBookingStatus,
      net_paid_amount: finalSummary.net_paid_amount,
      remaining_amount: finalSummary.remaining_amount,
      overpaid_amount: finalSummary.overpaid_amount,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat mencatat pembayaran manual."
    );
  }
}
