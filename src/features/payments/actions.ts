"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { normalizeIndonesianPhone } from "@/lib/phone";
import {
  buildPaymentProofStoragePath,
  extractClientIp,
  hashClientIp,
  MAX_PROOF_UPLOADS_PER_BOOKING,
  validatePaymentProofFile,
} from "@/lib/security";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  fetchVerifiedGuestOrderDetail,
  triggerLazyHoldExpiry,
} from "@/features/payments/lookup-service";
import { mapRecordGuestProofRpcError } from "@/features/payments/rpc-errors";
import {
  guestProofUploadFieldsSchema,
  RATE_LIMIT_WINDOW_MS,
  UNIFORM_LOOKUP_NOT_FOUND_MESSAGE,
  UPLOAD_PROOF_RATE_LIMIT_MAX,
} from "@/features/payments/schemas";
import { PAYMENT_PROOFS_BUCKET } from "@/features/payments/signed-url";
import type { UploadGuestProofResult } from "@/features/payments/types";
import { actionErr, actionOk, type ActionResult } from "@/types/action";

function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/**
 * Server Action unggah bukti transfer privat oleh tamu di halaman `/cek-pesanan`.
 *
 * Alur keamanan berlapis:
 * 1. Validasi field Zod (`paymentType` ketat `'dp' | 'pelunasan'`, nominal > 0) & normalisasi WA `628...`.
 * 2. Validasi file ketat server-side: ukuran <= 5 MB, ekstensi, MIME, dan magic bytes (JPG/PNG/WEBP/PDF).
 * 3. Cek rate limit (`upload_payment_proof`: maks 5 / 15 menit per IP hash) + lazy expiry.
 * 4. Pre-verifikasi pasangan `(booking_code, guest_whatsapp)`, kelayakan status/sisa tagihan,
 *    dan batas maks 5 unggahan per booking SEBELUM menulis objek ke bucket privat `payment-proofs`.
 * 5. Upload ke `payment-proofs/<booking_id>/<timestamp>-<uuid>.<ext>`.
 * 6. WAJIB memanggil RPC atomik `record_guest_payment_proof` (tidak pernah bare insert `payments`),
 *    sehingga `awaiting_payment -> awaiting_confirmation` & `hold_expires_at = NULL` berjalan atomik.
 * 7. Jika langkah RPC gagal, hapus file orphan dari Storage secara otomatis.
 */
export async function uploadGuestProofAction(
  formData: FormData
): Promise<ActionResult<UploadGuestProofResult>> {
  const rawFields = {
    bookingCode: readFormString(formData, "bookingCode"),
    whatsapp: readFormString(formData, "whatsapp"),
    paymentType: readFormString(formData, "paymentType"),
    amount: readFormString(formData, "amount"),
    paymentMethod: readFormString(formData, "paymentMethod"),
    senderNote: readFormString(formData, "senderNote"),
  };

  const parsed = guestProofUploadFieldsSchema.safeParse(rawFields);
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
      firstError ?? "Mohon periksa kembali data pembayaran yang Anda masukkan.",
      fieldErrors
    );
  }

  const normalizedWhatsapp = normalizeIndonesianPhone(parsed.data.whatsapp);
  if (!normalizedWhatsapp) {
    return actionErr("NOT_FOUND", UNIFORM_LOOKUP_NOT_FOUND_MESSAGE);
  }

  const rawFile = formData.get("proofFile");
  if (!(rawFile instanceof File)) {
    return actionErr(
      "UPLOAD_ERROR",
      "Silakan pilih file bukti transfer terlebih dahulu.",
      { proofFile: ["Silakan pilih file bukti transfer terlebih dahulu."] }
    );
  }

  let fileBytes: Uint8Array;
  try {
    fileBytes = new Uint8Array(await rawFile.arrayBuffer());
  } catch {
    return actionErr(
      "UPLOAD_ERROR",
      "Berkas bukti transfer tidak dapat dibaca. Silakan pilih file kembali.",
      { proofFile: ["Berkas bukti transfer tidak dapat dibaca."] }
    );
  }

  const fileCheck = validatePaymentProofFile({
    fileName: rawFile.name,
    mimeType: rawFile.type,
    size: rawFile.size,
    bytes: fileBytes,
  });

  if (!fileCheck.ok) {
    return actionErr("UPLOAD_ERROR", fileCheck.message, {
      proofFile: [fileCheck.message],
    });
  }

  const supabase = createAdminSupabaseClient();
  let uploadedStoragePath: string | null = null;

  const cleanupOrphanFile = async () => {
    if (!uploadedStoragePath) {
      return;
    }
    const pathToDelete = uploadedStoragePath;
    uploadedStoragePath = null;
    try {
      await supabase.storage.from(PAYMENT_PROOFS_BUCKET).remove([pathToDelete]);
    } catch {
      // Abaikan error pembersihan sekunder agar error utama tetap dikembalikan ke pengguna
    }
  };

  try {
    const requestHeaders = await headers();
    const actorHash = hashClientIp(extractClientIp(requestHeaders));

    // 1. Cek rate limit upload (5 percobaan / 15 menit per IP hash) sebelum menyentuh Storage
    const windowStartIso = new Date(
      Date.now() - RATE_LIMIT_WINDOW_MS
    ).toISOString();

    const { count: recentUploads, error: rateLimitError } = await supabase
      .from("rate_limit_events")
      .select("id", { count: "exact", head: true })
      .eq("action_key", "upload_payment_proof")
      .eq("actor_hash", actorHash)
      .gt("created_at", windowStartIso);

    if (rateLimitError) {
      throw new Error(
        `Gagal memeriksa batas unggahan: ${rateLimitError.message}`
      );
    }

    if ((recentUploads ?? 0) >= UPLOAD_PROOF_RATE_LIMIT_MAX) {
      return actionErr(
        "RATE_LIMITED",
        "Terlalu banyak percobaan unggah bukti transfer. Mohon tunggu sekitar 15 menit sebelum mencoba kembali."
      );
    }

    // 2. Lazy expiry + pre-verifikasi kelayakan pesanan sebelum upload ke Storage
    await triggerLazyHoldExpiry(supabase, { force: true });

    const existingOrder = await fetchVerifiedGuestOrderDetail(
      supabase,
      parsed.data.bookingCode,
      normalizedWhatsapp
    );

    if (!existingOrder) {
      await supabase.from("rate_limit_events").insert({
        action_key: "upload_payment_proof",
        actor_hash: actorHash,
      });
      return actionErr("NOT_FOUND", UNIFORM_LOOKUP_NOT_FOUND_MESSAGE);
    }

    if (
      existingOrder.status !== "awaiting_payment" &&
      existingOrder.status !== "awaiting_confirmation" &&
      existingOrder.status !== "confirmed"
    ) {
      return actionErr(
        "VALIDATION_ERROR",
        "Pesanan ini sudah tidak dapat menerima unggahan bukti pembayaran."
      );
    }

    if (
      existingOrder.status === "confirmed" &&
      existingOrder.payment_summary.remaining_amount <= 0
    ) {
      return actionErr("VALIDATION_ERROR", "Tagihan pesanan ini sudah lunas.");
    }

    if (existingOrder.proof_upload_count >= MAX_PROOF_UPLOADS_PER_BOOKING) {
      return actionErr(
        "UPLOAD_ERROR",
        "Batas maksimal 5 unggahan bukti pembayaran untuk pesanan ini telah tercapai. Silakan hubungi pengelola via WhatsApp."
      );
    }

    // 3. Unggah file ke bucket privat payment-proofs
    const storagePath = buildPaymentProofStoragePath(
      existingOrder.id,
      fileCheck.extension
    );

    const { error: uploadError } = await supabase.storage
      .from(PAYMENT_PROOFS_BUCKET)
      .upload(storagePath, fileBytes, {
        contentType: fileCheck.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return actionErr(
        "UPLOAD_ERROR",
        "Gagal mengunggah berkas bukti transfer ke penyimpanan. Silakan coba kembali."
      );
    }

    uploadedStoragePath = storagePath;

    // 4. WAJIB panggil RPC atomik record_guest_payment_proof
    const cleanSenderNote = parsed.data.senderNote
      ? parsed.data.senderNote
      : undefined;

    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "record_guest_payment_proof",
      {
        p_booking_code: existingOrder.booking_code,
        p_guest_whatsapp: normalizedWhatsapp,
        p_payment_type: parsed.data.paymentType,
        p_amount: parsed.data.amount,
        p_proof_path: storagePath,
        p_payment_method: parsed.data.paymentMethod,
        p_sender_note: cleanSenderNote,
        p_requester_ip_hash: actorHash,
      }
    );

    if (rpcError) {
      await cleanupOrphanFile();
      return mapRecordGuestProofRpcError(rpcError);
    }

    const row = Array.isArray(rpcData) ? rpcData[0] : null;
    if (!row) {
      await cleanupOrphanFile();
      return actionErr(
        "INTERNAL_ERROR",
        "Bukti pembayaran tidak berhasil tercatat. Silakan coba kembali."
      );
    }

    // File sudah tercatat resmi di database — tidak lagi dianggap orphan
    uploadedStoragePath = null;

    // 5. Ambil ulang detail pesanan terbaru (dengan status terbaru & Signed URL 10 menit)
    const updatedOrder = await fetchVerifiedGuestOrderDetail(
      supabase,
      existingOrder.booking_code,
      normalizedWhatsapp
    );

    if (!updatedOrder) {
      return actionErr(
        "INTERNAL_ERROR",
        "Bukti transfer berhasil diterima, tetapi tampilan pesanan gagal dimuat ulang. Silakan cek pesanan kembali."
      );
    }

    revalidatePath("/cek-pesanan");

    return actionOk({
      order: updatedOrder,
      uploadedPayment: {
        id: row.payment_id,
        payment_type: parsed.data.paymentType,
        amount: Number(row.amount),
        status: row.payment_status,
      },
    });
  } catch {
    await cleanupOrphanFile();
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat mengunggah bukti pembayaran. Silakan coba beberapa saat lagi atau hubungi pengelola melalui WhatsApp."
    );
  }
}
