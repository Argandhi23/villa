import { normalizeIndonesianPhone } from "@/lib/phone";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import type { PaymentStatus, PaymentType } from "@/types/action";

/**
 * Membersihkan istilah pencarian sebelum dipakai pada filter PostgREST `.or()`
 * agar karakter kontrol (koma, tanda kurung, wildcard, tanda kutip) tidak
 * memecah struktur filter atau membuka PostgREST filter injection.
 */
export function sanitizeCustomerSearchTerm(raw: string): string {
  return raw
    .trim()
    .replace(/[,()%*\\'"`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/**
 * Membangun daftar klausa `.or()` PostgREST yang aman untuk pencarian pelanggan
 * berdasarkan nama atau nomor WhatsApp (termasuk dukungan pencarian `08...` -> `628...`
 * dan `+628...` -> `628...`).
 */
export function buildCustomerSearchOrClauses(rawQuery: string): string[] {
  const sanitized = sanitizeCustomerSearchTerm(rawQuery);
  if (!sanitized) {
    return [];
  }

  const clauses = [
    `full_name.ilike.%${sanitized}%`,
    `whatsapp_number.ilike.%${sanitized}%`,
    `email.ilike.%${sanitized}%`,
  ];

  // Normalisasi angka WA lokal (`08...`, `+628...`, `+62 08...`, atau potongan digit `0812`)
  const digitsOnly = sanitized.replace(/[\s\-+.]/g, "");
  const normalizedFull = normalizeIndonesianPhone(sanitized);

  if (normalizedFull) {
    if (!clauses.includes(`whatsapp_number.ilike.%${normalizedFull}%`)) {
      clauses.push(`whatsapp_number.ilike.%${normalizedFull}%`);
    }
  } else if (/^08\d{1,}$/.test(digitsOnly)) {
    const convertedPrefix = `62${digitsOnly.slice(1)}`;
    clauses.push(`whatsapp_number.ilike.%${convertedPrefix}%`);
  } else if (/^6208\d{1,}$/.test(digitsOnly)) {
    const convertedPrefix = `62${digitsOnly.slice(3)}`;
    clauses.push(`whatsapp_number.ilike.%${convertedPrefix}%`);
  } else if (/^628\d{1,}$/.test(digitsOnly) && digitsOnly !== sanitized) {
    clauses.push(`whatsapp_number.ilike.%${digitsOnly}%`);
  }

  return clauses;
}

export interface CustomerPaymentRowLike {
  payment_type: PaymentType;
  status: PaymentStatus;
  amount: number;
}

/**
 * Menghitung Total Belanja Terverifikasi pelanggan secara deterministik:
 * `SUM(verified dp/pelunasan/tambahan) - SUM(verified refund)` (basis kas bersih).
 * Pembayaran `pending_verification` dan `rejected` tidak dihitung.
 */
export function calculateVerifiedCustomerSpend(
  payments: readonly CustomerPaymentRowLike[]
): number {
  let verifiedInflow = 0;
  let verifiedRefund = 0;

  for (const payment of payments) {
    if (payment.status !== "verified") {
      continue;
    }
    const amount = Number.isFinite(payment.amount) ? payment.amount : 0;
    if (payment.payment_type === "refund") {
      verifiedRefund += amount;
    } else {
      verifiedInflow += amount;
    }
  }

  return verifiedInflow - verifiedRefund;
}

/**
 * Membangun URL chat WhatsApp 1-klik (`https://wa.me/...`) untuk menyapa pelanggan
 * dari panel Admin melalui `buildWhatsAppUrl`. Mengembalikan `null` jika nomor tak valid.
 */
export function buildAdminCustomerChatUrl(params: {
  whatsappNumber: string;
  customerName: string;
  villaName?: string;
}): string | null {
  try {
    const villaName = params.villaName?.trim() || "Villa Pondok Rummi";
    const greeting = `Halo Kak ${params.customerName.trim()}, kami dari pengelola ${villaName}.`;
    return buildWhatsAppUrl(params.whatsappNumber, greeting);
  } catch {
    return null;
  }
}
