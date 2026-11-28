import { z } from "zod";
import { parseIsoDateStrict } from "@/lib/format";
import type { PaymentStatus, PaymentType } from "@/types/action";
import type { AdminBookingPickerOption } from "@/features/payments/admin-types";

export const ADMIN_PAYMENT_STATUS_OPTIONS: readonly PaymentStatus[] = [
  "pending_verification",
  "verified",
  "rejected",
];

export const ADMIN_PAYMENT_TYPE_OPTIONS: readonly PaymentType[] = [
  "dp",
  "pelunasan",
  "tambahan",
  "refund",
];

export const ADMIN_PAYMENT_METHOD_OPTIONS = [
  "Transfer Bank",
  "Tunai",
  "QRIS",
  "E-Wallet",
] as const;

const isoDateField = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (value) => parseIsoDateStrict(value) !== null,
      `${label} tidak valid.`
    );

/**
 * Membersihkan istilah pencarian sebelum digunakan pada filter PostgREST `.or()`
 * agar karakter kontrol (koma, tanda kurung, wildcard, kutip) tidak mengganggu query.
 */
export function sanitizePaymentSearchTerm(raw: string): string {
  return raw
    .trim()
    .replace(/[,()%*\\'"`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export interface ParsedAdminPaymentSearchParams {
  q: string;
  status: PaymentStatus | "all";
  paymentType: PaymentType | "all";
  paymentMethod: string;
  from: string;
  to: string;
  page: number;
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

/**
 * Mem-parse dan menormalisasi URL searchParams halaman `/admin/pembayaran`.
 * Jika kedua tanggal valid namun `from > to`, rentang ditukar otomatis agar tetap valid.
 */
export function parseAdminPaymentSearchParams(raw: {
  q?: string | string[];
  status?: string | string[];
  type?: string | string[];
  payment_type?: string | string[];
  method?: string | string[];
  payment_method?: string | string[];
  from?: string | string[];
  to?: string | string[];
  page?: string | string[];
}): ParsedAdminPaymentSearchParams {
  const q = readSingleParam(raw.q).trim().slice(0, 80);

  const rawStatus = readSingleParam(raw.status).trim();
  const status: PaymentStatus | "all" = ADMIN_PAYMENT_STATUS_OPTIONS.includes(
    rawStatus as PaymentStatus
  )
    ? (rawStatus as PaymentStatus)
    : "all";

  const rawType = (
    readSingleParam(raw.payment_type) || readSingleParam(raw.type)
  ).trim();
  const paymentType: PaymentType | "all" = ADMIN_PAYMENT_TYPE_OPTIONS.includes(
    rawType as PaymentType
  )
    ? (rawType as PaymentType)
    : "all";

  const rawMethod = (
    readSingleParam(raw.payment_method) || readSingleParam(raw.method)
  )
    .trim()
    .slice(0, 60);
  const paymentMethod =
    rawMethod.length > 0 && rawMethod !== "all" ? rawMethod : "all";

  const rawFrom = readSingleParam(raw.from).trim();
  const rawTo = readSingleParam(raw.to).trim();
  let from = parseIsoDateStrict(rawFrom) ? rawFrom : "";
  let to = parseIsoDateStrict(rawTo) ? rawTo : "";

  if (from && to && from > to) {
    const swappedFrom = to;
    const swappedTo = from;
    from = swappedFrom;
    to = swappedTo;
  }

  const rawPage = Number(readSingleParam(raw.page));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  return {
    q,
    status,
    paymentType,
    paymentMethod,
    from,
    to,
    page,
  };
}

/**
 * Membangun URL kanonik `/admin/pembayaran` dari filter aktif (menghilangkan nilai default).
 */
export function buildAdminPaymentHref(params: {
  q?: string;
  status?: PaymentStatus | "all";
  paymentType?: PaymentType | "all";
  paymentMethod?: string;
  from?: string;
  to?: string;
  page?: number;
}): string {
  const qs = new URLSearchParams();
  const cleanQ = params.q?.trim() ?? "";
  if (cleanQ) qs.set("q", cleanQ);
  if (params.status && params.status !== "all") qs.set("status", params.status);
  if (params.paymentType && params.paymentType !== "all") {
    qs.set("payment_type", params.paymentType);
  }
  if (params.paymentMethod && params.paymentMethod !== "all") {
    qs.set("payment_method", params.paymentMethod);
  }
  if (params.from && parseIsoDateStrict(params.from)) {
    qs.set("from", params.from);
  }
  if (params.to && parseIsoDateStrict(params.to)) {
    qs.set("to", params.to);
  }
  if (params.page && params.page > 1) {
    qs.set("page", String(params.page));
  }

  const query = qs.toString();
  return query ? `/admin/pembayaran?${query}` : "/admin/pembayaran";
}

/**
 * Menentukan jenis pembayaran & nominal awal yang disarankan saat Admin
 * memilih sebuah pemesanan pada dialog "+ Catat Pembayaran Manual".
 */
export function computeSuggestedManualPayment(
  option: Pick<
    AdminBookingPickerOption,
    "status" | "dp_amount" | "net_paid_amount" | "remaining_amount" | "overpaid_amount"
  >
): { paymentType: PaymentType; amount: number | null; canRecordInflow: boolean } {
  const isClosed = option.status === "cancelled" || option.status === "expired";
  const canRecordInflow = !isClosed;

  if (option.overpaid_amount > 0) {
    return {
      paymentType: "refund",
      amount: option.overpaid_amount,
      canRecordInflow,
    };
  }

  if (isClosed) {
    return {
      paymentType: "refund",
      amount: option.net_paid_amount > 0 ? option.net_paid_amount : null,
      canRecordInflow: false,
    };
  }

  if (option.net_paid_amount < option.dp_amount) {
    return {
      paymentType: "dp",
      amount: Math.max(1, option.dp_amount - option.net_paid_amount),
      canRecordInflow: true,
    };
  }

  if (option.remaining_amount > 0) {
    return {
      paymentType: "pelunasan",
      amount: option.remaining_amount,
      canRecordInflow: true,
    };
  }

  return {
    paymentType: "tambahan",
    amount: null,
    canRecordInflow: true,
  };
}

export const adminPaymentVerifySchema = z.object({
  paymentId: z.uuid("ID pembayaran tidak valid."),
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

export type AdminPaymentVerifyInput = z.input<typeof adminPaymentVerifySchema>;

export const adminPaymentRejectSchema = z.object({
  paymentId: z.uuid("ID pembayaran tidak valid."),
  rejectionReason: z
    .string()
    .trim()
    .min(3, "Alasan penolakan wajib diisi minimal 3 karakter.")
    .max(300, "Alasan penolakan maksimal 300 karakter."),
});

export type AdminPaymentRejectInput = z.input<typeof adminPaymentRejectSchema>;

export const adminPaymentManualRecordSchema = z.object({
  bookingId: z.uuid("Silakan pilih pemesanan terlebih dahulu."),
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

export type AdminPaymentManualRecordInput = z.input<
  typeof adminPaymentManualRecordSchema
>;
