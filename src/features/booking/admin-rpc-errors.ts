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
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "UNAUTHORIZED",
  "ACTIVE_HOLD_EXISTS",
  "RATE_LIMITED",
  "UPLOAD_ERROR",
  "INTERNAL_ERROR",
];

const DEFAULT_ADMIN_ERROR_MESSAGES: Record<ActionErrorCode, string> = {
  DATE_CONFLICT:
    "Rentang tanggal bertabrakan dengan pemesanan aktif lain atau tanggal yang diblokir pengelola.",
  VALIDATION_ERROR:
    "Data yang dimasukkan tidak sesuai ketentuan. Mohon periksa kembali formulir Anda.",
  NOT_FOUND: "Data yang diminta tidak ditemukan.",
  UNAUTHORIZED:
    "Sesi pengelola tidak valid atau Anda tidak memiliki izin untuk tindakan ini.",
  ACTIVE_HOLD_EXISTS: "Terdapat penahanan jadwal aktif untuk pemesanan ini.",
  RATE_LIMITED: "Terlalu banyak permintaan. Silakan coba beberapa saat lagi.",
  UPLOAD_ERROR: "Gagal memproses berkas.",
  INTERNAL_ERROR:
    "Terjadi kendala saat menyimpan perubahan. Silakan coba kembali.",
};

/**
 * Memetakan error RPC / PostgreSQL dari mutasi Admin (`create_admin_booking`,
 * `reschedule_booking`, `verify_payment`, `reject_payment`, update `bookings`)
 * menjadi `ActionResult` berbahasa Indonesia tanpa membocorkan detail teknis DB.
 */
export function mapAdminBookingRpcError(
  error: PostgrestErrorLike | null | undefined,
  fallbackMessage?: string
): ActionResult<never> {
  const rawMessage = error?.message?.trim() ?? "";
  const pgCode = error?.code?.trim() ?? "";

  for (const prefix of KNOWN_RPC_PREFIXES) {
    const marker = `${prefix}:`;
    if (rawMessage.startsWith(marker)) {
      const cleanMessage = rawMessage.slice(marker.length).trim();
      return actionErr(
        prefix,
        cleanMessage || DEFAULT_ADMIN_ERROR_MESSAGES[prefix]
      );
    }
  }

  // Pelanggaran GiST exclusion constraint (bookings_no_overlap)
  if (pgCode === "23P01" || rawMessage.includes("bookings_no_overlap")) {
    return actionErr(
      "DATE_CONFLICT",
      DEFAULT_ADMIN_ERROR_MESSAGES.DATE_CONFLICT
    );
  }

  // Pelanggaran RLS / hak akses
  if (pgCode === "42501") {
    return actionErr("UNAUTHORIZED", DEFAULT_ADMIN_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // Pelanggaran CHECK constraint (mis. discount_amount > subtotal_amount)
  if (pgCode === "23514") {
    return actionErr(
      "VALIDATION_ERROR",
      DEFAULT_ADMIN_ERROR_MESSAGES.VALIDATION_ERROR
    );
  }

  return actionErr(
    "INTERNAL_ERROR",
    fallbackMessage ?? DEFAULT_ADMIN_ERROR_MESSAGES.INTERNAL_ERROR
  );
}
