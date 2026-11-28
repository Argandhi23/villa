import {
  actionErr,
  type ActionErrorCode,
  type ActionResult,
} from "@/types/action";

interface PostgrestErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
}

const KNOWN_RPC_PREFIXES: readonly ActionErrorCode[] = [
  "DATE_CONFLICT",
  "ACTIVE_HOLD_EXISTS",
  "RATE_LIMITED",
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "UNAUTHORIZED",
  "UPLOAD_ERROR",
  "INTERNAL_ERROR",
];

const DEFAULT_ERROR_MESSAGES: Record<ActionErrorCode, string> = {
  DATE_CONFLICT:
    "Maaf, tanggal yang Anda pilih baru saja dipesan tamu lain atau sedang tidak tersedia. Kalender telah diperbarui, silakan pilih tanggal lain.",
  ACTIVE_HOLD_EXISTS:
    "Nomor WhatsApp atau perangkat ini masih memiliki pesanan yang menunggu pembayaran. Silakan selesaikan pembayaran pesanan sebelumnya di halaman Cek Pesanan terlebih dahulu.",
  RATE_LIMITED:
    "Terlalu banyak percobaan pemesanan dalam waktu singkat. Mohon tunggu sekitar 15 menit sebelum mencoba kembali.",
  VALIDATION_ERROR:
    "Data pemesanan belum lengkap atau tidak sesuai ketentuan. Silakan periksa kembali formulir Anda.",
  NOT_FOUND:
    "Data pesanan tidak ditemukan. Periksa kembali informasi yang Anda masukkan.",
  UNAUTHORIZED: "Anda tidak memiliki izin untuk melakukan tindakan ini.",
  UPLOAD_ERROR: "Gagal memproses berkas yang diunggah.",
  INTERNAL_ERROR:
    "Terjadi kendala saat memproses pemesanan Anda. Silakan coba beberapa saat lagi atau hubungi pengelola melalui WhatsApp.",
};

/**
 * Memetakan error RPC `create_guest_booking` (P0001 berprefiks kode domain,
 * pelanggaran GiST 23P01, atau check constraint 23514) menjadi `ActionResult`
 * berbahasa Indonesia yang ramah tanpa membocorkan detail teknis PostgreSQL.
 */
export function mapCreateGuestBookingRpcError(
  error: PostgrestErrorLike | null | undefined
): ActionResult<never> {
  const rawMessage = error?.message?.trim() ?? "";
  const pgCode = error?.code?.trim() ?? "";

  for (const prefix of KNOWN_RPC_PREFIXES) {
    const marker = `${prefix}:`;
    if (rawMessage.startsWith(marker)) {
      const cleanMessage = rawMessage.slice(marker.length).trim();
      return actionErr(prefix, cleanMessage || DEFAULT_ERROR_MESSAGES[prefix]);
    }
  }

  // GiST exclusion constraint (bookings_no_overlap)
  if (pgCode === "23P01" || rawMessage.includes("bookings_no_overlap")) {
    return actionErr("DATE_CONFLICT", DEFAULT_ERROR_MESSAGES.DATE_CONFLICT);
  }

  // Check constraint violations
  if (pgCode === "23514") {
    return actionErr(
      "VALIDATION_ERROR",
      DEFAULT_ERROR_MESSAGES.VALIDATION_ERROR
    );
  }

  return actionErr("INTERNAL_ERROR", DEFAULT_ERROR_MESSAGES.INTERNAL_ERROR);
}
