import { z } from "zod";
import { diffDaysIso } from "@/features/availability/calendar-utils";
import { parseIsoDateStrict } from "@/lib/format";

export const MAX_SPECIAL_RATE_RANGE_DAYS = 90;
export const MAX_BLOCKED_DATE_NIGHTS = 365;

const isoDateField = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (value) => parseIsoDateStrict(value) !== null,
      `${label} tidak valid.`
    );

const optionalRoomIdField = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine(
    (value) => value === "" || value === "all" || z.uuid().safeParse(value).success,
    "Pilihan tipe kamar tidak valid."
  )
  .transform((value) => (value === "" || value === "all" ? null : value));

export const createBlockedDateSchema = z
  .object({
    roomId: optionalRoomIdField,
    roomUnitId: optionalRoomIdField,
    startDate: isoDateField("Tanggal mulai blokir"),
    endDate: isoDateField("Tanggal buka kembali"),
    reason: z
      .string()
      .trim()
      .min(3, "Alasan blokir tanggal wajib diisi minimal 3 karakter.")
      .max(200, "Alasan blokir tanggal maksimal 200 karakter."),
  })
  .superRefine((data, ctx) => {
    if (
      parseIsoDateStrict(data.startDate) &&
      parseIsoDateStrict(data.endDate)
    ) {
      const nights = diffDaysIso(data.startDate, data.endDate);
      if (nights < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message:
            "Tanggal buka kembali harus setelah tanggal mulai blokir (minimal 1 malam).",
        });
      } else if (nights > MAX_BLOCKED_DATE_NIGHTS) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: `Rentang blokir maksimal ${MAX_BLOCKED_DATE_NIGHTS} malam dalam satu entri.`,
        });
      }
    }
  });

export type CreateBlockedDateInput = z.input<typeof createBlockedDateSchema>;

export const deleteBlockedDateSchema = z.object({
  id: z.uuid("ID blokir tanggal tidak valid."),
});

export type DeleteBlockedDateInput = z.input<typeof deleteBlockedDateSchema>;

export const upsertSpecialRatesSchema = z
  .object({
    roomId: optionalRoomIdField,
    mode: z.enum(["single", "range"]).default("single"),
    startDate: isoDateField("Tanggal mulai tarif khusus"),
    endDate: z
      .string()
      .trim()
      .optional()
      .default(""),
    nightlyPrice: z.coerce
      .number({ message: "Tarif per malam harus berupa angka." })
      .int("Tarif per malam harus berupa bilangan bulat Rupiah.")
      .min(0, "Tarif per malam tidak boleh negatif.")
      .max(1_000_000_000, "Tarif per malam melebihi batas wajar."),
    label: z
      .string()
      .trim()
      .min(2, "Label tarif khusus wajib diisi minimal 2 karakter.")
      .max(100, "Label tarif khusus maksimal 100 karakter."),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "range") {
      if (!data.endDate || !parseIsoDateStrict(data.endDate)) {
        ctx.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "Tanggal akhir tarif khusus tidak valid.",
        });
        return;
      }

      if (parseIsoDateStrict(data.startDate)) {
        const diff = diffDaysIso(data.startDate, data.endDate);
        if (diff < 0) {
          ctx.addIssue({
            code: "custom",
            path: ["endDate"],
            message:
              "Tanggal akhir harus sama dengan atau setelah tanggal mulai.",
          });
        } else if (diff + 1 > MAX_SPECIAL_RATE_RANGE_DAYS) {
          ctx.addIssue({
            code: "custom",
            path: ["endDate"],
            message: `Rentang tarif khusus maksimal ${MAX_SPECIAL_RATE_RANGE_DAYS} hari dalam satu kali simpan.`,
          });
        }
      }
    }
  });

export type UpsertSpecialRatesInput = z.input<typeof upsertSpecialRatesSchema>;

export const deleteSpecialRateSchema = z
  .object({
    id: z.uuid("ID tarif khusus tidak valid.").optional(),
    rateDate: isoDateField("Tanggal tarif khusus").optional(),
    roomId: optionalRoomIdField,
  })
  .refine((data) => Boolean(data.id || data.rateDate), {
    message: "ID atau tanggal tarif khusus wajib diisi.",
  });

export type DeleteSpecialRateInput = z.input<typeof deleteSpecialRateSchema>;
