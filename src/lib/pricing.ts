import { parseIsoDateStrict } from "@/lib/format";
import type {
  BookingStatus,
  NightlyPriceBreakdownItem,
  PaymentStatus,
  PaymentType,
} from "@/types/action";

export interface SpecialRateInput {
  rate_date: string;
  nightly_price: number;
  label: string;
  room_id?: string | null;
}

/**
 * Menyelesaikan daftar tarif khusus efektif untuk satu kamar tertentu.
 * Prioritas: tarif khusus spesifik kamar (`room_id === targetRoomId`) mengalahkan
 * tarif khusus global (`room_id == null`) pada tanggal yang sama.
 */
export function resolveRoomSpecialRates(
  specialRates: readonly SpecialRateInput[],
  targetRoomId: string | null | undefined
): Map<string, SpecialRateInput> {
  const resolved = new Map<string, SpecialRateInput>();

  // Langkah 1: masukkan tarif global (`room_id == null`) sebagai dasar
  for (const rate of specialRates) {
    if (!rate.room_id) {
      resolved.set(rate.rate_date, rate);
    }
  }

  // Langkah 2: timpa dengan tarif spesifik kamar bila tersedia
  if (targetRoomId) {
    for (const rate of specialRates) {
      if (rate.room_id === targetRoomId) {
        resolved.set(rate.rate_date, rate);
      }
    }
  }

  return resolved;
}

export interface CalculateBookingPricingInput {
  checkIn: string;
  checkOut: string;
  weekdayPrice: number;
  weekendPrice: number;
  /** Konvensi 0=Minggu .. 6=Sabtu (default [5, 6] yaitu Jumat & Sabtu). */
  weekendNights?: readonly number[];
  /** Daftar atau map tarif tanggal khusus (menimpa weekday/weekend). */
  specialRates?: readonly SpecialRateInput[] | ReadonlyMap<string, SpecialRateInput>;
  /** Persentase DP (10–100, default 50). */
  dpPercentage: number;
  /** Diskon negosiasi khusus Admin (default 0, maks subtotal_amount). */
  discountAmount?: number;
  /** Biaya tambahan khusus Admin seperti extra bed/late check-out (default 0). */
  extraChargeAmount?: number;
  /** Batas maksimum malam jika ingin divalidasi (opsional, mis. 30 untuk booking online). */
  maxNights?: number;
}

export interface BookingPricingResult {
  nights_count: number;
  price_breakdown: NightlyPriceBreakdownItem[];
  subtotal_amount: number;
  discount_amount: number;
  extra_charge_amount: number;
  total_amount: number;
  dp_percentage_snapshot: number;
  dp_amount: number;
}

const DEFAULT_WEEKEND_NIGHTS: readonly number[] = [5, 6];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatUtcDateToIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isSpecialRateMap(
  value: readonly SpecialRateInput[] | ReadonlyMap<string, SpecialRateInput>
): value is ReadonlyMap<string, SpecialRateInput> {
  return "get" in value && typeof value.get === "function";
}

function buildSpecialRateMap(
  specialRates?: readonly SpecialRateInput[] | ReadonlyMap<string, SpecialRateInput>
): Map<string, SpecialRateInput> {
  if (!specialRates) {
    return new Map();
  }

  if (isSpecialRateMap(specialRates)) {
    return new Map(specialRates);
  }

  const map = new Map<string, SpecialRateInput>();
  for (const rate of specialRates) {
    map.set(rate.rate_date, rate);
  }
  return map;
}

/**
 * Menghitung rincian tarif per malam dan snapshot finansial untuk interval [checkIn, checkOut).
 * Logika ini merupakan cerminan persis aturan SQL di docs/01-prd.md dan docs/03-database-schema.md:
 * - Prioritas tarif malam: special_rates > weekend_nights > weekday_price.
 * - total_amount = subtotal_amount - discount_amount + extra_charge_amount.
 * - dp_amount = ROUND((subtotal_amount - discount_amount) * dp_percentage_snapshot / 100.0).
 */
export function calculateBookingPricing(
  input: CalculateBookingPricingInput
): BookingPricingResult {
  const startDate = parseIsoDateStrict(input.checkIn);
  const endDate = parseIsoDateStrict(input.checkOut);

  if (!startDate || !endDate) {
    throw new Error("Tanggal check-in atau check-out tidak valid.");
  }

  const nightsCount = Math.round(
    (endDate.getTime() - startDate.getTime()) / MS_PER_DAY
  );

  if (nightsCount < 1) {
    throw new Error("Tanggal check-out harus setelah tanggal check-in.");
  }

  if (input.maxNights !== undefined && nightsCount > input.maxNights) {
    throw new Error(
      `Maksimal lama menginap per pemesanan adalah ${input.maxNights} malam.`
    );
  }

  if (input.weekdayPrice < 0 || input.weekendPrice < 0) {
    throw new Error("Tarif malam tidak boleh bernilai negatif.");
  }

  if (
    !Number.isInteger(input.dpPercentage) ||
    input.dpPercentage < 10 ||
    input.dpPercentage > 100
  ) {
    throw new Error("Persentase DP harus berupa bilangan bulat antara 10 hingga 100.");
  }

  const weekendNightSet = new Set(input.weekendNights ?? DEFAULT_WEEKEND_NIGHTS);
  const specialRateMap = buildSpecialRateMap(input.specialRates);

  const priceBreakdown: NightlyPriceBreakdownItem[] = [];
  let subtotalAmount = 0;

  for (let offset = 0; offset < nightsCount; offset += 1) {
    const nightDate = new Date(startDate.getTime() + offset * MS_PER_DAY);
    const isoDate = formatUtcDateToIso(nightDate);
    const specialRate = specialRateMap.get(isoDate);

    if (specialRate) {
      if (specialRate.nightly_price < 0) {
        throw new Error(`Tarif khusus pada tanggal ${isoDate} tidak boleh negatif.`);
      }
      priceBreakdown.push({
        date: isoDate,
        rate_type: "special",
        label: specialRate.label,
        price: specialRate.nightly_price,
      });
      subtotalAmount += specialRate.nightly_price;
      continue;
    }

    const dayOfWeek = nightDate.getUTCDay(); // 0=Minggu .. 6=Sabtu
    if (weekendNightSet.has(dayOfWeek)) {
      priceBreakdown.push({
        date: isoDate,
        rate_type: "weekend",
        label: "Tarif Akhir Pekan",
        price: input.weekendPrice,
      });
      subtotalAmount += input.weekendPrice;
      continue;
    }

    priceBreakdown.push({
      date: isoDate,
      rate_type: "weekday",
      label: "Tarif Hari Biasa",
      price: input.weekdayPrice,
    });
    subtotalAmount += input.weekdayPrice;
  }

  const discountAmount = input.discountAmount ?? 0;
  const extraChargeAmount = input.extraChargeAmount ?? 0;

  if (discountAmount < 0 || discountAmount > subtotalAmount) {
    throw new Error(
      "Diskon tidak boleh negatif dan tidak boleh melebihi subtotal malam."
    );
  }

  if (extraChargeAmount < 0) {
    throw new Error("Biaya tambahan tidak boleh bernilai negatif.");
  }

  const totalAmount = subtotalAmount - discountAmount + extraChargeAmount;
  const dpBase = subtotalAmount - discountAmount;
  const dpAmount = Math.round((dpBase * input.dpPercentage) / 100);

  return {
    nights_count: nightsCount,
    price_breakdown: priceBreakdown,
    subtotal_amount: subtotalAmount,
    discount_amount: discountAmount,
    extra_charge_amount: extraChargeAmount,
    total_amount: totalAmount,
    dp_percentage_snapshot: input.dpPercentage,
    dp_amount: dpAmount,
  };
}

export interface PaymentLedgerEntry {
  payment_type: PaymentType;
  status: PaymentStatus;
  amount: number;
}

export type PaymentSummaryBadge =
  | "Belum Bayar"
  | "Sebagian"
  | "DP Masuk"
  | "Lunas";

export interface BookingPaymentSummary {
  verified_inflow: number;
  verified_refund: number;
  net_paid_amount: number;
  remaining_amount: number;
  overpaid_amount: number;
  payment_badge: PaymentSummaryBadge;
  needs_refund: boolean;
}

/**
 * Menghitung ringkasan status pembayaran per booking dari ledger `payments`.
 * Selaras dengan aturan di docs/01-prd.md bagian 2.3 & villa-booking-domain.
 */
export function calculateBookingPaymentSummary(input: {
  totalAmount: number;
  dpAmount: number;
  bookingStatus: BookingStatus;
  payments: readonly PaymentLedgerEntry[];
}): BookingPaymentSummary {
  let verifiedInflow = 0;
  let verifiedRefund = 0;

  for (const payment of input.payments) {
    if (payment.status !== "verified") {
      continue;
    }
    if (payment.payment_type === "refund") {
      verifiedRefund += payment.amount;
    } else {
      verifiedInflow += payment.amount;
    }
  }

  const netPaidAmount = verifiedInflow - verifiedRefund;
  const isClosed =
    input.bookingStatus === "cancelled" || input.bookingStatus === "expired";

  const remainingAmount = isClosed
    ? 0
    : Math.max(0, input.totalAmount - netPaidAmount);
  const overpaidAmount = Math.max(0, netPaidAmount - input.totalAmount);

  let paymentBadge: PaymentSummaryBadge;
  if (netPaidAmount <= 0) {
    paymentBadge = "Belum Bayar";
  } else if (netPaidAmount >= input.totalAmount) {
    paymentBadge = "Lunas";
  } else if (netPaidAmount >= input.dpAmount) {
    paymentBadge = "DP Masuk";
  } else {
    paymentBadge = "Sebagian";
  }

  return {
    verified_inflow: verifiedInflow,
    verified_refund: verifiedRefund,
    net_paid_amount: netPaidAmount,
    remaining_amount: remainingAmount,
    overpaid_amount: overpaidAmount,
    payment_badge: paymentBadge,
    needs_refund: overpaidAmount > 0,
  };
}
