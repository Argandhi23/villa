import { z } from "zod";
import { normalizeIndonesianPhone } from "@/lib/phone";
import { MAX_PROOF_UPLOADS_PER_BOOKING } from "@/lib/security";
import type { BookingStatus } from "@/types/action";
import type { GuestAllowedPaymentType } from "@/features/payments/types";

export const UNIFORM_LOOKUP_NOT_FOUND_MESSAGE =
  "Pesanan tidak ditemukan. Periksa kembali Kode Booking dan Nomor WhatsApp Anda.";

export const LOOKUP_RATE_LIMIT_MAX = 15;
export const UPLOAD_PROOF_RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const SIGNED_PROOF_URL_TTL_SECONDS = 600; // 10 menit

export const guestLookupSchema = z.object({
  bookingCode: z
    .string()
    .trim()
    .min(1, "Kode Booking wajib diisi.")
    .max(32, "Kode Booking tidak valid.")
    .transform((val) => val.toUpperCase()),
  whatsapp: z
    .string()
    .trim()
    .min(1, "Nomor WhatsApp wajib diisi.")
    .refine(
      (val) => normalizeIndonesianPhone(val) !== null,
      "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890 atau +6281234567890)."
    ),
});

export const guestProofUploadFieldsSchema = z.object({
  bookingCode: z
    .string()
    .trim()
    .min(1, "Kode Booking wajib diisi.")
    .max(32, "Kode Booking tidak valid.")
    .transform((val) => val.toUpperCase()),
  whatsapp: z
    .string()
    .trim()
    .min(1, "Nomor WhatsApp wajib diisi.")
    .refine(
      (val) => normalizeIndonesianPhone(val) !== null,
      "Nomor WhatsApp tidak valid."
    ),
  paymentType: z.enum(["dp", "pelunasan"], {
    message: "Jenis pembayaran hanya boleh DP atau Pelunasan.",
  }),
  amount: z.coerce
    .number({
      message: "Nominal transfer harus berupa angka yang valid.",
    })
    .int("Nominal transfer harus berupa bilangan bulat Rupiah.")
    .min(1, "Nominal transfer harus lebih dari Rp 0.")
    .max(1_000_000_000, "Nominal transfer melebihi batas wajar."),
  paymentMethod: z
    .string()
    .trim()
    .max(60, "Metode pembayaran maksimal 60 karakter.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : "Transfer Bank")),
  senderNote: z
    .string()
    .trim()
    .max(200, "Catatan pengirim maksimal 200 karakter.")
    .optional()
    .default(""),
});

export type ParsedGuestLookupInput = z.infer<typeof guestLookupSchema>;
export type ParsedGuestProofUploadFields = z.infer<
  typeof guestProofUploadFieldsSchema
>;

/**
 * Menentukan kelayakan unggah bukti transfer tamu serta rekomendasi default
 * jenis pembayaran (`dp` vs `pelunasan`) dan nominal sesuai aturan PRD C5.
 */
export function evaluateGuestProofEligibility(input: {
  bookingStatus: BookingStatus;
  dpAmount: number;
  netPaidAmount: number;
  remainingAmount: number;
  proofUploadCount: number;
}): {
  isStatusEligible: boolean;
  canUploadProof: boolean;
  defaultPaymentType: GuestAllowedPaymentType;
  defaultPaymentAmount: number;
} {
  const isStatusEligible =
    input.bookingStatus === "awaiting_payment" ||
    input.bookingStatus === "awaiting_confirmation" ||
    (input.bookingStatus === "confirmed" && input.remainingAmount > 0);

  const canUploadProof =
    isStatusEligible && input.proofUploadCount < MAX_PROOF_UPLOADS_PER_BOOKING;

  const needsDp = input.netPaidAmount < input.dpAmount;
  const defaultPaymentType: GuestAllowedPaymentType = needsDp
    ? "dp"
    : "pelunasan";

  const remainingDp = Math.max(0, input.dpAmount - input.netPaidAmount);
  const defaultPaymentAmount = needsDp
    ? Math.max(1, remainingDp)
    : Math.max(1, input.remainingAmount);

  return {
    isStatusEligible,
    canUploadProof,
    defaultPaymentType,
    defaultPaymentAmount,
  };
}
