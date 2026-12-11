import { z } from "zod";
import { parseIsoDateStrict } from "@/lib/format";
import { normalizeIndonesianPhone } from "@/lib/phone";
import { diffDaysIso } from "@/features/availability/calendar-utils";

const emailValidator = z.email();

const isoDateField = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (value) => parseIsoDateStrict(value) !== null,
      `${label} tidak valid.`
    );

export const guestBookingSchema = z
  .object({
    roomId: z.uuid("Pilih tipe kamar yang valid.").optional(),
    checkIn: isoDateField("Tanggal check-in"),
    checkOut: isoDateField("Tanggal check-out"),
    fullName: z
      .string()
      .trim()
      .min(2, "Nama lengkap wajib diisi minimal 2 karakter.")
      .max(120, "Nama lengkap maksimal 120 karakter."),
    whatsapp: z
      .string()
      .trim()
      .min(1, "Nomor WhatsApp wajib diisi.")
      .refine(
        (value) => normalizeIndonesianPhone(value) !== null,
        "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890 atau +6281234567890)."
      ),
    email: z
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
      .number()
      .int("Jumlah tamu harus berupa bilangan bulat.")
      .min(1, "Jumlah tamu minimal 1 orang.")
      .max(50, "Jumlah tamu melebihi batas yang diizinkan."),
    specialRequests: z
      .string()
      .trim()
      .max(500, "Catatan permintaan khusus maksimal 500 karakter.")
      .optional()
      .default(""),
    agreePolicy: z.boolean().refine((val) => val === true, {
      message:
        "Anda harus menyetujui kebijakan pemesanan dan pembatalan terlebih dahulu.",
    }),
    website: z.string().optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (!parseIsoDateStrict(data.checkIn) || !parseIsoDateStrict(data.checkOut)) {
      return;
    }
    const nights = diffDaysIso(data.checkIn, data.checkOut);
    if (nights < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["checkOut"],
        message: "Tanggal check-out harus setelah tanggal check-in.",
      });
    }
  });

export type ParsedGuestBookingInput = z.infer<typeof guestBookingSchema>;
