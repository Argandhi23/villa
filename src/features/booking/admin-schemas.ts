import { z } from "zod";
import { diffDaysIso } from "@/features/availability/calendar-utils";
import { parseIsoDateStrict } from "@/lib/format";
import { normalizeIndonesianPhone } from "@/lib/phone";
import type { BookingStatus } from "@/types/action";

const emailValidator = z.email();

const isoDateField = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (value) => parseIsoDateStrict(value) !== null,
      `${label} tidak valid.`
    );

export const ADMIN_BOOKING_STATUS_OPTIONS: readonly BookingStatus[] = [
  "awaiting_payment",
  "awaiting_confirmation",
  "confirmed",
  "completed",
  "cancelled",
  "expired",
];

export const PAYMENT_METHOD_OPTIONS = [
  "Transfer Bank",
  "Tunai",
  "QRIS",
  "E-Wallet",
] as const;

/**
 * Membersihkan istilah pencarian sebelum dipakai pada filter PostgREST `.or()`
 * agar karakter kontrol (koma, tanda kurung, wildcard) tidak merusak query.
 */
export function sanitizePostgrestSearchTerm(raw: string): string {
  return raw
    .trim()
    .replace(/[,()%*\\'"`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export type AdminTargetBookingStatus = "confirmed" | "completed" | "cancelled";

/**
 * Aturan transisi status pemesanan manual oleh Admin (sesuai PRD 2.3 & A2).
 */
export function isValidAdminStatusTransition(
  currentStatus: BookingStatus,
  targetStatus: AdminTargetBookingStatus
): boolean {
  switch (targetStatus) {
    case "confirmed":
      return (
        currentStatus === "awaiting_payment" ||
        currentStatus === "awaiting_confirmation"
      );
    case "completed":
      return currentStatus === "confirmed";
    case "cancelled":
      return (
        currentStatus === "awaiting_payment" ||
        currentStatus === "awaiting_confirmation" ||
        currentStatus === "confirmed"
      );
  }
}

export const adminCreateBookingSchema = z
  .object({
    roomId: z.uuid("Pilih tipe kamar yang valid.").optional(),
    roomUnitId: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine(
        (value) => value === "" || z.uuid().safeParse(value).success,
        "Pilih nomor kamar fisik yang valid."
      )
      .transform((value) => (value === "" ? undefined : value)),
    checkIn: isoDateField("Tanggal check-in"),
    checkOut: isoDateField("Tanggal check-out"),
    guestName: z
      .string()
      .trim()
      .min(2, "Nama lengkap tamu wajib diisi minimal 2 karakter.")
      .max(120, "Nama lengkap tamu maksimal 120 karakter."),
    guestWhatsapp: z
      .string()
      .trim()
      .min(1, "Nomor WhatsApp tamu wajib diisi.")
      .refine(
        (value) => normalizeIndonesianPhone(value) !== null,
        "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890 atau +6281234567890)."
      ),
    guestEmail: z
      .string()
      .trim()
      .max(160, "Alamat email maksimal 160 karakter.")
      .refine(
        (value) => value === "" || emailValidator.safeParse(value).success,
        "Format alamat email tidak valid."
      )
      .optional()
      .default(""),
    guestCount: z.coerce
      .number({ message: "Jumlah tamu harus berupa angka." })
      .int("Jumlah tamu harus berupa bilangan bulat.")
      .min(1, "Jumlah tamu minimal 1 orang.")
      .max(50, "Jumlah tamu melebihi batas yang diizinkan."),
    specialRequests: z
      .string()
      .trim()
      .max(500, "Catatan permintaan tamu maksimal 500 karakter.")
      .optional()
      .default(""),
    discountAmount: z.coerce
      .number({ message: "Nominal diskon harus berupa angka." })
      .int("Nominal diskon harus berupa bilangan bulat Rupiah.")
      .min(0, "Nominal diskon tidak boleh negatif.")
      .max(1_000_000_000, "Nominal diskon melebihi batas wajar.")
      .default(0),
    discountReason: z
      .string()
      .trim()
      .max(200, "Alasan diskon maksimal 200 karakter.")
      .optional()
      .default(""),
    extraChargeAmount: z.coerce
      .number({ message: "Nominal biaya tambahan harus berupa angka." })
      .int("Nominal biaya tambahan harus berupa bilangan bulat Rupiah.")
      .min(0, "Biaya tambahan tidak boleh negatif.")
      .max(1_000_000_000, "Biaya tambahan melebihi batas wajar.")
      .default(0),
    extraChargeNote: z
      .string()
      .trim()
      .max(200, "Keterangan biaya tambahan maksimal 200 karakter.")
      .optional()
      .default(""),
    initialStatus: z.enum(["awaiting_payment", "confirmed"], {
      message: "Status awal harus Menunggu Pembayaran atau Dikonfirmasi.",
    }),
    adminNotes: z
      .string()
      .trim()
      .max(1000, "Catatan internal maksimal 1000 karakter.")
      .optional()
      .default(""),
    recordInitialPayment: z.boolean().default(false),
    initialPaymentAmount: z.coerce
      .number({ message: "Nominal pembayaran awal harus berupa angka." })
      .int("Nominal pembayaran awal harus berupa bilangan bulat Rupiah.")
      .min(0, "Nominal pembayaran awal tidak boleh negatif.")
      .max(1_000_000_000, "Nominal pembayaran awal melebihi batas wajar.")
      .optional()
      .default(0),
    initialPaymentType: z
      .enum(["dp", "pelunasan", "tambahan"], {
        message: "Jenis pembayaran awal tidak valid.",
      })
      .default("dp"),
    initialPaymentMethod: z
      .string()
      .trim()
      .max(60, "Metode pembayaran maksimal 60 karakter.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : "Transfer Bank")),
    initialPaymentDate: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || parseIsoDateStrict(val) !== null,
        "Tanggal pembayaran awal tidak valid."
      )
      .optional()
      .default(""),
  })
  .superRefine((data, ctx) => {
    if (
      parseIsoDateStrict(data.checkIn) &&
      parseIsoDateStrict(data.checkOut) &&
      diffDaysIso(data.checkIn, data.checkOut) < 1
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["checkOut"],
        message: "Tanggal check-out harus setelah tanggal check-in.",
      });
    }

    if (data.recordInitialPayment && data.initialPaymentAmount < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["initialPaymentAmount"],
        message: "Nominal pembayaran awal harus lebih dari Rp 0.",
      });
    }
  });

export type AdminCreateBookingInput = z.input<typeof adminCreateBookingSchema>;

export const adminRescheduleBookingSchema = z
  .object({
    bookingId: z.uuid("ID pemesanan tidak valid."),
    newRoomId: z.uuid("Pilih tipe kamar tujuan yang valid.").optional(),
    newRoomUnitId: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine(
        (value) => value === "" || z.uuid().safeParse(value).success,
        "Pilih nomor kamar fisik tujuan yang valid."
      )
      .transform((value) => (value === "" ? undefined : value)),
    newCheckIn: isoDateField("Tanggal check-in baru"),
    newCheckOut: isoDateField("Tanggal check-out baru"),
    recalculatePrice: z.boolean().default(true),
    reason: z
      .string()
      .trim()
      .max(300, "Alasan perubahan jadwal maksimal 300 karakter.")
      .optional()
      .default(""),
  })
  .superRefine((data, ctx) => {
    if (
      parseIsoDateStrict(data.newCheckIn) &&
      parseIsoDateStrict(data.newCheckOut) &&
      diffDaysIso(data.newCheckIn, data.newCheckOut) < 1
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["newCheckOut"],
        message: "Tanggal check-out baru harus setelah tanggal check-in baru.",
      });
    }
  });

export type AdminRescheduleBookingInput = z.input<
  typeof adminRescheduleBookingSchema
>;

export const adminUpdateAdjustmentsSchema = z.object({
  bookingId: z.uuid("ID pemesanan tidak valid."),
  discountAmount: z.coerce
    .number({ message: "Nominal diskon harus berupa angka." })
    .int("Nominal diskon harus berupa bilangan bulat Rupiah.")
    .min(0, "Nominal diskon tidak boleh negatif.")
    .max(1_000_000_000, "Nominal diskon melebihi batas wajar."),
  discountReason: z
    .string()
    .trim()
    .max(200, "Alasan diskon maksimal 200 karakter.")
    .optional()
    .default(""),
  extraChargeAmount: z.coerce
    .number({ message: "Nominal biaya tambahan harus berupa angka." })
    .int("Nominal biaya tambahan harus berupa bilangan bulat Rupiah.")
    .min(0, "Biaya tambahan tidak boleh negatif.")
    .max(1_000_000_000, "Biaya tambahan melebihi batas wajar."),
  extraChargeNote: z
    .string()
    .trim()
    .max(200, "Keterangan biaya tambahan maksimal 200 karakter.")
    .optional()
    .default(""),
});

export type AdminUpdateAdjustmentsInput = z.input<
  typeof adminUpdateAdjustmentsSchema
>;

export const adminUpdateBookingStatusSchema = z.object({
  bookingId: z.uuid("ID pemesanan tidak valid."),
  targetStatus: z.enum(["confirmed", "completed", "cancelled"], {
    message: "Status tujuan tidak valid.",
  }),
  cancellationReason: z
    .string()
    .trim()
    .max(300, "Alasan pembatalan maksimal 300 karakter.")
    .optional()
    .default(""),
});

export type AdminUpdateBookingStatusInput = z.input<
  typeof adminUpdateBookingStatusSchema
>;

export const adminUpdateNotesSchema = z.object({
  bookingId: z.uuid("ID pemesanan tidak valid."),
  adminNotes: z
    .string()
    .trim()
    .max(2000, "Catatan internal maksimal 2000 karakter."),
});

export type AdminUpdateNotesInput = z.input<typeof adminUpdateNotesSchema>;

export const adminVerifyPaymentSchema = z.object({
  paymentId: z.uuid("ID pembayaran tidak valid."),
  bookingId: z.uuid("ID pemesanan tidak valid."),
  verifiedAmount: z.coerce
    .number({ message: "Nominal terverifikasi harus berupa angka." })
    .int("Nominal terverifikasi harus berupa bilangan bulat Rupiah.")
    .min(1, "Nominal terverifikasi harus lebih dari Rp 0.")
    .max(1_000_000_000, "Nominal terverifikasi melebihi batas wajar."),
  paymentMethod: z
    .string()
    .trim()
    .min(1, "Metode pembayaran wajib diisi.")
    .max(60, "Metode pembayaran maksimal 60 karakter."),
  adminNotes: z
    .string()
    .trim()
    .max(300, "Catatan verifikasi maksimal 300 karakter.")
    .optional()
    .default(""),
});

export type AdminVerifyPaymentInput = z.input<typeof adminVerifyPaymentSchema>;

export const adminRejectPaymentSchema = z.object({
  paymentId: z.uuid("ID pembayaran tidak valid."),
  bookingId: z.uuid("ID pemesanan tidak valid."),
  rejectionReason: z
    .string()
    .trim()
    .min(3, "Alasan penolakan wajib diisi minimal 3 karakter.")
    .max(300, "Alasan penolakan maksimal 300 karakter."),
});

export type AdminRejectPaymentInput = z.input<typeof adminRejectPaymentSchema>;

export const adminRecordPaymentSchema = z.object({
  bookingId: z.uuid("ID pemesanan tidak valid."),
  paymentType: z.enum(["dp", "pelunasan", "tambahan", "refund"], {
    message: "Jenis pembayaran tidak valid.",
  }),
  amount: z.coerce
    .number({ message: "Nominal pembayaran harus berupa angka." })
    .int("Nominal pembayaran harus berupa bilangan bulat Rupiah.")
    .min(1, "Nominal pembayaran harus lebih dari Rp 0.")
    .max(1_000_000_000, "Nominal pembayaran melebihi batas wajar."),
  paymentMethod: z
    .string()
    .trim()
    .min(1, "Metode pembayaran wajib diisi.")
    .max(60, "Metode pembayaran maksimal 60 karakter."),
  paymentDate: isoDateField("Tanggal pembayaran"),
  adminNotes: z
    .string()
    .trim()
    .max(300, "Catatan pembayaran maksimal 300 karakter.")
    .optional()
    .default(""),
});

export type AdminRecordPaymentInput = z.input<typeof adminRecordPaymentSchema>;
