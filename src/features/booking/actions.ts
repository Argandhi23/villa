"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { normalizeIndonesianPhone } from "@/lib/phone";
import { extractClientIp, hashClientIp } from "@/lib/security";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { mapCreateGuestBookingRpcError } from "@/features/booking/rpc-errors";
import { guestBookingSchema } from "@/features/booking/schemas";
import type {
  GuestBookingActionInput,
  GuestBookingReceipt,
} from "@/features/booking/types";
import {
  actionErr,
  actionOk,
  type ActionResult,
  type NightlyPriceBreakdownItem,
} from "@/types/action";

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

/**
 * Server Action pembuatan pemesanan tamu publik.
 *
 * Keamanan & integritas:
 * 1. Menolak halus bila hidden honeypot terisi bot.
 * 2. Validasi Zod ketat (hanya field publik; tanpa harga/hold dari klien).
 * 3. Normalisasi nomor WhatsApp ke `628...`.
 * 4. Hashing IP klien dengan salted SHA-256 (`RATE_LIMIT_SALT`) — IP mentah tidak disimpan.
 * 5. Memanggil RPC atomik `create_guest_booking` melalui server-only client (`admin.ts`)
 *    dengan advisory lock, lazy expiry, rate limit 5/15m, batas 1 hold aktif per WA & IP,
 *    kalkulasi harga otoritatif di DB, dan constraint GiST anti double-booking.
 */
export async function createGuestBookingAction(
  rawInput: GuestBookingActionInput
): Promise<ActionResult<GuestBookingReceipt>> {
  // 1. Cek honeypot tersembunyi sebelum akses DB
  if (typeof rawInput?.website === "string" && rawInput.website.trim() !== "") {
    return actionErr(
      "VALIDATION_ERROR",
      "Permintaan pemesanan tidak dapat diproses. Silakan muat ulang halaman dan coba kembali."
    );
  }

  // 2. Validasi Zod
  const parsed = guestBookingSchema.safeParse(rawInput);
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    const fieldErrors: Record<string, string[]> = {};
    for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[key] = messages;
      }
    }

    const firstFieldError = Object.values(fieldErrors)[0]?.[0];
    return actionErr(
      "VALIDATION_ERROR",
      firstFieldError ??
        "Mohon periksa kembali data pemesanan yang Anda masukkan.",
      fieldErrors
    );
  }

  const normalizedWhatsapp = normalizeIndonesianPhone(parsed.data.whatsapp);
  if (!normalizedWhatsapp) {
    return actionErr(
      "VALIDATION_ERROR",
      "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).",
      {
        whatsapp: [
          "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).",
        ],
      }
    );
  }

  try {
    // 3. Salted SHA-256 IP hash (tidak pernah menyimpan IP mentah)
    const requestHeaders = await headers();
    const clientIp = extractClientIp(requestHeaders);
    const requesterIpHash = hashClientIp(clientIp);

    // 4. Panggil RPC atomik create_guest_booking lewat server-only admin client
    const supabase = createAdminSupabaseClient();
    const cleanEmail = parsed.data.email ? parsed.data.email : undefined;
    const cleanSpecialRequests = parsed.data.specialRequests
      ? parsed.data.specialRequests
      : undefined;

    const { data, error } = await supabase.rpc("create_guest_booking", {
      p_check_in: parsed.data.checkIn,
      p_check_out: parsed.data.checkOut,
      p_guest_name: parsed.data.fullName,
      p_guest_whatsapp: normalizedWhatsapp,
      p_guest_email: cleanEmail,
      p_guest_count: parsed.data.guestCount,
      p_special_requests: cleanSpecialRequests,
      p_requester_ip_hash: requesterIpHash,
      ...(parsed.data.roomId ? { p_room_id: parsed.data.roomId } : {}),
    });

    if (error) {
      return mapCreateGuestBookingRpcError(error);
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return actionErr(
        "INTERNAL_ERROR",
        "Pemesanan tidak menghasilkan data konfirmasi. Silakan periksa halaman Cek Pesanan atau hubungi pengelola."
      );
    }

    // 5. Segarkan rute /booking agar pengunjung berikutnya melihat tanggal langsung terkunci
    revalidatePath("/booking");

    const receipt: GuestBookingReceipt = {
      id: row.id,
      booking_code: row.booking_code,
      customer_id: row.customer_id,
      room_id: row.room_id,
      room_name_snapshot: row.room_name_snapshot,
      room_unit_id: row.room_unit_id,
      room_unit_label_snapshot: row.room_unit_label_snapshot,
      guest_name: parsed.data.fullName,
      guest_whatsapp: normalizedWhatsapp,
      guest_email: cleanEmail ?? null,
      check_in: row.check_in,
      check_out: row.check_out,
      nights_count: Number(row.nights_count),
      guest_count: Number(row.guest_count),
      special_requests: cleanSpecialRequests ?? null,
      status: row.status,
      hold_expires_at: row.hold_expires_at,
      price_breakdown: parsePriceBreakdown(row.price_breakdown),
      subtotal_amount: Number(row.subtotal_amount),
      discount_amount: Number(row.discount_amount),
      extra_charge_amount: Number(row.extra_charge_amount),
      total_amount: Number(row.total_amount),
      dp_percentage_snapshot: Number(row.dp_percentage_snapshot),
      dp_amount: Number(row.dp_amount),
      created_at: row.created_at,
      server_now: row.created_at,
    };

    return actionOk(receipt);
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memproses pemesanan Anda. Silakan coba beberapa saat lagi atau hubungi pengelola melalui WhatsApp."
    );
  }
}
