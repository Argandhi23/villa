"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { normalizeIndonesianPhone } from "@/lib/phone";
import { extractClientIp, hashClientIp } from "@/lib/security";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  fetchVerifiedGuestOrderDetail,
  triggerLazyHoldExpiry,
} from "@/features/payments/lookup-service";
import {
  guestLookupSchema,
  LOOKUP_RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
  UNIFORM_LOOKUP_NOT_FOUND_MESSAGE,
} from "@/features/payments/schemas";
import type { GuestOrderDetail } from "@/features/payments/types";
import { actionErr, actionOk, type ActionResult } from "@/types/action";

export interface LookupGuestBookingInput {
  bookingCode: string;
  whatsapp: string;
}

/**
 * Server Action pengecekan status pesanan publik (`/cek-pesanan`).
 *
 * Keamanan:
 * 1. Validasi format dasar dengan Zod + normalisasi WA ke `628...`.
 * 2. Rate limit sliding-window berbasis Postgres (`rate_limit_events`,
 *    `action_key = 'lookup_guest_booking'`, maks 15 percobaan / 15 menit per IP hash).
 * 3. Lazy expiry terhadap hold yang melewati batas waktu.
 * 4. Verifikasi pasangan `(booking_code, guest_whatsapp)` via server-only admin client.
 * 5. Pesan error seragam anti-enumerasi jika kode/WA tidak cocok.
 */
export async function lookupGuestBookingAction(
  rawInput: LookupGuestBookingInput
): Promise<ActionResult<GuestOrderDetail>> {
  const parsed = guestLookupSchema.safeParse(rawInput);
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    const fieldErrors: Record<string, string[]> = {};
    for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[key] = messages;
      }
    }
    const firstError = Object.values(fieldErrors)[0]?.[0];
    return actionErr(
      "VALIDATION_ERROR",
      firstError ?? "Masukkan Kode Booking dan Nomor WhatsApp yang valid.",
      fieldErrors
    );
  }

  const normalizedWhatsapp = normalizeIndonesianPhone(parsed.data.whatsapp);
  if (!normalizedWhatsapp) {
    return actionErr("NOT_FOUND", UNIFORM_LOOKUP_NOT_FOUND_MESSAGE);
  }

  try {
    const requestHeaders = await headers();
    const actorHash = hashClientIp(extractClientIp(requestHeaders));
    const supabase = createAdminSupabaseClient();

    // 1. Cek rate limit 15 percobaan / 15 menit per IP hash
    const windowStartIso = new Date(
      Date.now() - RATE_LIMIT_WINDOW_MS
    ).toISOString();

    const { count: recentAttempts, error: rateLimitReadError } = await supabase
      .from("rate_limit_events")
      .select("id", { count: "exact", head: true })
      .eq("action_key", "lookup_guest_booking")
      .eq("actor_hash", actorHash)
      .gt("created_at", windowStartIso);

    if (rateLimitReadError) {
      throw new Error(
        `Gagal memeriksa rate limit pencarian: ${rateLimitReadError.message}`
      );
    }

    if ((recentAttempts ?? 0) >= LOOKUP_RATE_LIMIT_MAX) {
      return actionErr(
        "RATE_LIMITED",
        "Terlalu banyak percobaan pencarian pesanan. Mohon tunggu sekitar 15 menit sebelum mencoba kembali."
      );
    }

    // 2. Catat percobaan pencarian (mencegah brute-force enumerasi kode/WA)
    const { error: rateLimitInsertError } = await supabase
      .from("rate_limit_events")
      .insert({
        action_key: "lookup_guest_booking",
        actor_hash: actorHash,
      });

    if (rateLimitInsertError) {
      throw new Error(
        `Gagal mencatat log rate limit pencarian: ${rateLimitInsertError.message}`
      );
    }

    // 3. Jalankan lazy expiry agar hold kedaluwarsa langsung tampil sebagai expired
    await triggerLazyHoldExpiry(supabase, { force: true });

    // 4. Verifikasi pasangan (booking_code, guest_whatsapp) & bangun detail + Signed URLs
    const order = await fetchVerifiedGuestOrderDetail(
      supabase,
      parsed.data.bookingCode,
      normalizedWhatsapp
    );

    if (!order) {
      return actionErr("NOT_FOUND", UNIFORM_LOOKUP_NOT_FOUND_MESSAGE);
    }

    return actionOk(order);
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memeriksa pesanan Anda. Silakan coba beberapa saat lagi atau hubungi pengelola melalui WhatsApp."
    );
  }
}
