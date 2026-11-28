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

const DEFAULT_SCHEDULE_ERROR_MESSAGES: Record<ActionErrorCode, string> = {
  DATE_CONFLICT:
    "Rentang tanggal tidak dapat diblokir karena bertabrakan dengan pemesanan aktif.",
  VALIDATION_ERROR:
    "Data jadwal yang dimasukkan tidak sesuai ketentuan. Mohon periksa kembali formulir Anda.",
  NOT_FOUND: "Data jadwal yang diminta tidak ditemukan.",
  UNAUTHORIZED:
    "Sesi pengelola tidak valid atau Anda tidak memiliki izin untuk tindakan ini.",
  ACTIVE_HOLD_EXISTS: "Terdapat penahanan jadwal aktif pada tanggal tersebut.",
  RATE_LIMITED: "Terlalu banyak permintaan. Silakan coba beberapa saat lagi.",
  UPLOAD_ERROR: "Gagal memproses berkas.",
  INTERNAL_ERROR:
    "Terjadi kendala saat menyimpan perubahan jadwal. Silakan coba kembali.",
};

/**
 * Memetakan error RPC / PostgreSQL dari mutasi jadwal Admin (`create_blocked_date`,
 * hapus `blocked_dates`, upsert/hapus `special_rates`) menjadi `ActionResult`
 * berbahasa Indonesia tanpa membocorkan detail teknis DB.
 */
export function mapScheduleRpcError(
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
        cleanMessage || DEFAULT_SCHEDULE_ERROR_MESSAGES[prefix]
      );
    }
  }

  // Trigger defense-in-depth `blocked_dates_no_booking_overlap_trg` atau GiST conflict
  if (
    pgCode === "23P01" ||
    rawMessage.includes("blocked_dates_no_booking_overlap")
  ) {
    return actionErr(
      "DATE_CONFLICT",
      DEFAULT_SCHEDULE_ERROR_MESSAGES.DATE_CONFLICT
    );
  }

  // Pelanggaran RLS / hak akses
  if (pgCode === "42501") {
    return actionErr(
      "UNAUTHORIZED",
      DEFAULT_SCHEDULE_ERROR_MESSAGES.UNAUTHORIZED
    );
  }

  // Pelanggaran CHECK constraint (mis. end_date <= start_date atau nightly_price < 0)
  if (pgCode === "23514") {
    return actionErr(
      "VALIDATION_ERROR",
      DEFAULT_SCHEDULE_ERROR_MESSAGES.VALIDATION_ERROR
    );
  }

  return actionErr(
    "INTERNAL_ERROR",
    fallbackMessage ?? DEFAULT_SCHEDULE_ERROR_MESSAGES.INTERNAL_ERROR
  );
}
