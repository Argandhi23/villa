import { describe, expect, it } from "vitest";
import {
  calculateBookingPaymentSummary,
  calculateBookingPricing,
  resolveRoomSpecialRates,
} from "@/lib/pricing";

describe("calculateBookingPricing", () => {
  const baseSettings = {
    weekdayPrice: 1_750_000,
    weekendPrice: 2_250_000,
    weekendNights: [5, 6] as const, // Jumat & Sabtu
    dpPercentage: 50,
  };

  it("menghitung tarif hari biasa saja dan DP 50% dengan tepat", () => {
    // 2026-12-07 (Senin) -> 2026-12-10 (Kamis): 3 malam (Sen, Sel, Rab)
    const result = calculateBookingPricing({
      ...baseSettings,
      checkIn: "2026-12-07",
      checkOut: "2026-12-10",
    });

    expect(result.nights_count).toBe(3);
    expect(result.price_breakdown).toEqual([
      {
        date: "2026-12-07",
        rate_type: "weekday",
        label: "Tarif Hari Biasa",
        price: 1_750_000,
      },
      {
        date: "2026-12-08",
        rate_type: "weekday",
        label: "Tarif Hari Biasa",
        price: 1_750_000,
      },
      {
        date: "2026-12-09",
        rate_type: "weekday",
        label: "Tarif Hari Biasa",
        price: 1_750_000,
      },
    ]);
    expect(result.subtotal_amount).toBe(5_250_000);
    expect(result.total_amount).toBe(5_250_000);
    expect(result.dp_percentage_snapshot).toBe(50);
    expect(result.dp_amount).toBe(2_625_000);
  });

  it("menghitung campuran weekday dan weekend pada interval setengah-terbuka [check_in, check_out)", () => {
    // 2026-12-10 (Kamis) -> 2026-12-13 (Minggu): Kamis (weekday), Jumat (weekend), Sabtu (weekend)
    // Minggu (check-out) TIDAK dihitung sebagai malam menginap
    const result = calculateBookingPricing({
      ...baseSettings,
      checkIn: "2026-12-10",
      checkOut: "2026-12-13",
    });

    expect(result.nights_count).toBe(3);
    expect(result.price_breakdown.map((item) => item.rate_type)).toEqual([
      "weekday",
      "weekend",
      "weekend",
    ]);
    expect(result.subtotal_amount).toBe(1_750_000 + 2_250_000 + 2_250_000);
    expect(result.total_amount).toBe(6_250_000);
    expect(result.dp_amount).toBe(3_125_000);
  });

  it("memprioritaskan special_rates menimpa weekday maupun weekend", () => {
    // 2026-12-24 (Kamis/weekday), 2026-12-25 (Jumat/weekend -> special), 2026-12-26 (Sabtu/weekend)
    const result = calculateBookingPricing({
      ...baseSettings,
      checkIn: "2026-12-24",
      checkOut: "2026-12-27",
      specialRates: [
        {
          rate_date: "2026-12-24",
          nightly_price: 2_800_000,
          label: "Malam Natal",
        },
        {
          rate_date: "2026-12-25",
          nightly_price: 3_250_000,
          label: "Libur Natal",
        },
      ],
    });

    expect(result.nights_count).toBe(3);
    expect(result.price_breakdown).toEqual([
      {
        date: "2026-12-24",
        rate_type: "special",
        label: "Malam Natal",
        price: 2_800_000,
      },
      {
        date: "2026-12-25",
        rate_type: "special",
        label: "Libur Natal",
        price: 3_250_000,
      },
      {
        date: "2026-12-26",
        rate_type: "weekend",
        label: "Tarif Akhir Pekan",
        price: 2_250_000,
      },
    ]);
    expect(result.subtotal_amount).toBe(8_300_000);
    expect(result.dp_amount).toBe(4_150_000);
  });

  it("mendukung konfigurasi weekend_nights kustom (mis. Sabtu & Minggu)", () => {
    // 2026-12-11 (Jumat), 2026-12-12 (Sabtu), 2026-12-13 (Minggu)
    const result = calculateBookingPricing({
      ...baseSettings,
      weekendNights: [6, 0],
      checkIn: "2026-12-11",
      checkOut: "2026-12-14",
    });

    expect(result.price_breakdown.map((item) => item.rate_type)).toEqual([
      "weekday",
      "weekend",
      "weekend",
    ]);
  });

  it("menghitung diskon, biaya tambahan, dan DP snapshot sesuai aturan (DP dari subtotal - diskon, tanpa extra charge)", () => {
    const result = calculateBookingPricing({
      ...baseSettings,
      checkIn: "2026-12-07",
      checkOut: "2026-12-09", // 2 malam weekday = 3.500.000
      dpPercentage: 33,
      discountAmount: 500_000,
      extraChargeAmount: 400_000,
    });

    expect(result.subtotal_amount).toBe(3_500_000);
    expect(result.discount_amount).toBe(500_000);
    expect(result.extra_charge_amount).toBe(400_000);
    // total = 3.500.000 - 500.000 + 400.000
    expect(result.total_amount).toBe(3_400_000);
    // dp = ROUND((3.500.000 - 500.000) * 33 / 100) = 990.000 (tidak memasukkan extra_charge)
    expect(result.dp_percentage_snapshot).toBe(33);
    expect(result.dp_amount).toBe(990_000);
  });

  it("membulatkan DP half-up seperti PostgreSQL ROUND(... / 100.0)", () => {
    const result = calculateBookingPricing({
      weekdayPrice: 1_001,
      weekendPrice: 1_001,
      dpPercentage: 50,
      checkIn: "2026-12-07",
      checkOut: "2026-12-08",
    });

    // 1001 * 50 / 100 = 500.5 -> 501
    expect(result.dp_amount).toBe(501);
  });

  it("menolak rentang tanggal tidak valid, melebihi maxNights, atau parameter finansial ilegal", () => {
    expect(() =>
      calculateBookingPricing({
        ...baseSettings,
        checkIn: "2026-12-10",
        checkOut: "2026-12-10",
      })
    ).toThrow();

    expect(() =>
      calculateBookingPricing({
        ...baseSettings,
        checkIn: "2026-12-12",
        checkOut: "2026-12-10",
      })
    ).toThrow();

    expect(() =>
      calculateBookingPricing({
        ...baseSettings,
        checkIn: "2026-02-30",
        checkOut: "2026-03-02",
      })
    ).toThrow();

    expect(() =>
      calculateBookingPricing({
        ...baseSettings,
        checkIn: "2026-12-01",
        checkOut: "2027-01-05",
        maxNights: 30,
      })
    ).toThrow();

    expect(() =>
      calculateBookingPricing({
        ...baseSettings,
        checkIn: "2026-12-07",
        checkOut: "2026-12-08",
        discountAmount: 2_000_000, // > subtotal 1.750.000
      })
    ).toThrow();

    expect(() =>
      calculateBookingPricing({
        ...baseSettings,
        checkIn: "2026-12-07",
        checkOut: "2026-12-08",
        dpPercentage: 5, // di bawah batas minimal 10%
      })
    ).toThrow();
  });
});

describe("calculateBookingPaymentSummary", () => {
  it("mengabaikan pembayaran pending/rejected serta mengurangi refund terverifikasi", () => {
    const summary = calculateBookingPaymentSummary({
      totalAmount: 4_000_000,
      dpAmount: 2_000_000,
      bookingStatus: "confirmed",
      payments: [
        { payment_type: "dp", status: "verified", amount: 2_000_000 },
        { payment_type: "pelunasan", status: "pending_verification", amount: 2_000_000 },
        { payment_type: "pelunasan", status: "rejected", amount: 1_000_000 },
        { payment_type: "tambahan", status: "verified", amount: 500_000 },
        { payment_type: "refund", status: "verified", amount: 300_000 },
      ],
    });

    expect(summary.verified_inflow).toBe(2_500_000);
    expect(summary.verified_refund).toBe(300_000);
    expect(summary.net_paid_amount).toBe(2_200_000);
    expect(summary.remaining_amount).toBe(1_800_000);
    expect(summary.overpaid_amount).toBe(0);
    expect(summary.payment_badge).toBe("DP Masuk");
    expect(summary.needs_refund).toBe(false);
  });

  it("mendeteksi kelebihan bayar (Perlu Refund) saat total turun setelah reschedule/diskon", () => {
    const summary = calculateBookingPaymentSummary({
      totalAmount: 3_000_000,
      dpAmount: 1_500_000,
      bookingStatus: "confirmed",
      payments: [
        { payment_type: "dp", status: "verified", amount: 3_500_000 },
      ],
    });

    expect(summary.remaining_amount).toBe(0);
    expect(summary.overpaid_amount).toBe(500_000);
    expect(summary.payment_badge).toBe("Lunas");
    expect(summary.needs_refund).toBe(true);
  });

  it("mengembalikan remaining_amount = 0 untuk pesanan cancelled/expired", () => {
    const summary = calculateBookingPaymentSummary({
      totalAmount: 4_000_000,
      dpAmount: 2_000_000,
      bookingStatus: "cancelled",
      payments: [{ payment_type: "dp", status: "verified", amount: 1_000_000 }],
    });

    expect(summary.net_paid_amount).toBe(1_000_000);
    expect(summary.remaining_amount).toBe(0);
    expect(summary.payment_badge).toBe("Sebagian");
  });
});

describe("resolveRoomSpecialRates", () => {
  it("memprioritaskan tarif khusus per kamar di atas tarif khusus global dan mengabaikan kamar lain", () => {
    const resolved = resolveRoomSpecialRates(
      [
        {
          room_id: null,
          rate_date: "2026-12-31",
          nightly_price: 400_000,
          label: "Malam Tahun Baru Global",
        },
        {
          room_id: "room-premier",
          rate_date: "2026-12-31",
          nightly_price: 500_000,
          label: "Tahun Baru Premier View",
        },
        {
          room_id: "room-standard",
          rate_date: "2026-12-25",
          nightly_price: 250_000,
          label: "Natal Standard",
        },
      ],
      "room-premier"
    );

    expect(resolved.get("2026-12-31")?.nightly_price).toBe(500_000);
    expect(resolved.get("2026-12-31")?.label).toBe("Tahun Baru Premier View");
    expect(resolved.has("2026-12-25")).toBe(false);

    const standardResolved = resolveRoomSpecialRates(
      [
        {
          room_id: null,
          rate_date: "2026-12-31",
          nightly_price: 400_000,
          label: "Malam Tahun Baru Global",
        },
        {
          room_id: "room-premier",
          rate_date: "2026-12-31",
          nightly_price: 500_000,
          label: "Tahun Baru Premier View",
        },
      ],
      "room-standard"
    );

    expect(standardResolved.get("2026-12-31")?.nightly_price).toBe(400_000);
  });
});
