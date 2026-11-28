import { z } from "zod";

const emailValidator = z.email();

export const adminUpdateCustomerSchema = z.object({
  customerId: z.uuid("ID pelanggan tidak valid."),
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap pelanggan wajib diisi minimal 2 karakter.")
    .max(120, "Nama lengkap pelanggan maksimal 120 karakter."),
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
  address: z
    .string()
    .trim()
    .max(500, "Alamat pelanggan maksimal 500 karakter.")
    .optional()
    .default(""),
  internalNotes: z
    .string()
    .trim()
    .max(2000, "Catatan internal maksimal 2000 karakter.")
    .optional()
    .default(""),
});

export type AdminUpdateCustomerInput = z.input<typeof adminUpdateCustomerSchema>;
