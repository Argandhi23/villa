import {
  actionErr,
  type ActionErrorCode,
  type ActionResult,
} from "@/types/action";
import { UNIFORM_LOOKUP_NOT_FOUND_MESSAGE } from "@/features/payments/schemas";

interface PostgrestErrorLike {
  code?: string | null;
  message?: string | null;
}

const KNOWN_RPC_PREFIXES: readonly ActionErrorCode[] = [
  "NOT_FOUND",
  "RATE_LIMITED",
  "UPLOAD_ERROR",
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "DATE_CONFLICT",
  "ACTIVE_HOLD_EXISTS",
  "INTERNAL_ERROR",
];

const DEFAULT_PAYMENT_RPC_MESSAGES: Record<ActionErrorCode, string> = {
  NOT_FOUND: UNIFORM_LOOKUP_NOT_FOUND_MESSAGE,
  RATE_LIMITED:
    "Terlalu banyak percobaan unggah bukti transfer. Mohon tunggu sekitar 15 menit sebelum mencoba kembali.",
  UPLOAD_ERROR:
    "Gagal menyimpan bukti pembayaran. Pastikan berkas valid dan belum melebihi batas unggahan.",
  VALIDATION_ERROR:
    "Data pembayaran tidak valid atau pesanan ini sudah tidak dapat menerima unggahan bukti.",
  UNAUTHORIZED: "Anda tidak memiliki izin untuk melakukan tindakan ini.",
  DATE_CONFLICT: "Jadwal pemesanan tidak lagi tersedia.",
  ACTIVE_HOLD_EXISTS: "Masih terdapat pemesanan aktif yang menunggu pembayaran.",
  INTERNAL_ERROR:
    "Terjadi kendala saat menyimpan bukti pembayaran. Silakan coba kembali atau hubungi pengelola melalui WhatsApp.",
};

/**
 * Memetakan error RPC `record_guest_payment_proof` menjadi `ActionResult`
 * Bahasa Indonesia ramah pengguna tanpa membocorkan detail PostgreSQL.
 */
export function mapRecordGuestProofRpcError(
  error: PostgrestErrorLike | null | undefined
): ActionResult<never> {
  const rawMessage = error?.message?.trim() ?? "";

  for (const prefix of KNOWN_RPC_PREFIXES) {
    const marker = `${prefix}:`;
    if (rawMessage.startsWith(marker)) {
      if (prefix === "NOT_FOUND") {
        return actionErr("NOT_FOUND", UNIFORM_LOOKUP_NOT_FOUND_MESSAGE);
      }
      const cleanMessage = rawMessage.slice(marker.length).trim();
      return actionErr(
        prefix,
        cleanMessage || DEFAULT_PAYMENT_RPC_MESSAGES[prefix]
      );
    }
  }

  return actionErr("INTERNAL_ERROR", DEFAULT_PAYMENT_RPC_MESSAGES.INTERNAL_ERROR);
}
