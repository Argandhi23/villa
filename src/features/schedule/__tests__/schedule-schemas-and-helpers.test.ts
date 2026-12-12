import { describe, expect, it } from "vitest";
import {
  buildScheduleMonthDays,
  expandInclusiveDateRange,
  formatGuestNameSnippet,
  getBlockedInclusiveLastNight,
  getMonthBoundaries,
  parseMonthParam,
  resolveEffectiveNightlyRate,
} from "@/features/schedule/calendar-helpers";
import { mapScheduleRpcError } from "@/features/schedule/rpc-errors";
import {
  createBlockedDateSchema,
  deleteBlockedDateSchema,
  deleteSpecialRateSchema,
  upsertSpecialRatesSchema,
} from "@/features/schedule/schemas";
import type {
  ScheduleActiveBooking,
  ScheduleBlockedDate,
  ScheduleSpecialRate,
} from "@/features/schedule/types";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("Schedule Zod schemas", () => {
  it("memvalidasi blokir tanggal interval setengah-terbuka [startDate, endDate)", () => {
    expect(
      createBlockedDateSchema.safeParse({
        startDate: "2026-12-10",
        endDate: "2026-12-12",
        reason: "Perawatan kolam renang",
      }).success
    ).toBe(true);

    // Ditolak bila endDate <= startDate
    expect(
      createBlockedDateSchema.safeParse({
        startDate: "2026-12-10",
        endDate: "2026-12-10",
        reason: "Perawatan",
      }).success
    ).toBe(false);

    // Valid dengan roomId dan roomUnitId spesifik
    expect(
      createBlockedDateSchema.safeParse({
        roomId: VALID_UUID,
        roomUnitId: VALID_UUID,
        startDate: "2026-12-10",
        endDate: "2026-12-12",
        reason: "Perawatan kamar mandi",
      }).success
    ).toBe(true);

    // Ditolak bila roomUnitId bukan UUID valid
    expect(
      createBlockedDateSchema.safeParse({
        roomId: VALID_UUID,
        roomUnitId: "kamar-1",
        startDate: "2026-12-10",
        endDate: "2026-12-12",
        reason: "Perawatan kamar mandi",
      }).success
    ).toBe(false);

    // Ditolak bila alasan terlalu singkat
    expect(
      createBlockedDateSchema.safeParse({
        startDate: "2026-12-10",
        endDate: "2026-12-11",
        reason: "Ok",
      }).success
    ).toBe(false);
  });

  it("memvalidasi tarif khusus tunggal dan rentang tanggal inklusif", () => {
    expect(
      upsertSpecialRatesSchema.safeParse({
        mode: "single",
        startDate: "2026-12-25",
        nightlyPrice: 3250000,
        label: "Peak Season Natal",
      }).success
    ).toBe(true);

    expect(
      upsertSpecialRatesSchema.safeParse({
        mode: "range",
        startDate: "2026-12-24",
        endDate: "2026-12-26",
        nightlyPrice: 3500000,
        label: "Libur Natal",
      }).success
    ).toBe(true);

    // Ditolak bila endDate < startDate pada mode range
    expect(
      upsertSpecialRatesSchema.safeParse({
        mode: "range",
        startDate: "2026-12-26",
        endDate: "2026-12-24",
        nightlyPrice: 3500000,
        label: "Libur Natal",
      }).success
    ).toBe(false);

    // Ditolak bila rentang melebihi 90 hari
    expect(
      upsertSpecialRatesSchema.safeParse({
        mode: "range",
        startDate: "2026-01-01",
        endDate: "2026-05-01",
        nightlyPrice: 3000000,
        label: "Terlalu Panjang",
      }).success
    ).toBe(false);

    // Ditolak bila harga negatif
    expect(
      upsertSpecialRatesSchema.safeParse({
        mode: "single",
        startDate: "2026-12-25",
        nightlyPrice: -50000,
        label: "Salah",
      }).success
    ).toBe(false);
  });

  it("memvalidasi penghapusan blokir tanggal dan tarif khusus", () => {
    expect(deleteBlockedDateSchema.safeParse({ id: VALID_UUID }).success).toBe(
      true
    );
    expect(
      deleteBlockedDateSchema.safeParse({ id: "bukan-uuid" }).success
    ).toBe(false);
    expect(
      deleteSpecialRateSchema.safeParse({ rateDate: "2026-12-31" }).success
    ).toBe(true);
    expect(
      deleteSpecialRateSchema.safeParse({ rateDate: "2026-02-30" }).success
    ).toBe(false);
  });
});

describe("Schedule calendar helpers", () => {
  it("mem-parse parameter bulan dan menghitung batas tanggal termasuk tahun kabisat", () => {
    expect(parseMonthParam("2028-02", "2026-11-28")).toEqual({
      year: 2028,
      month: 2,
    });
    expect(parseMonthParam("tidak-valid", "2026-11-28")).toEqual({
      year: 2026,
      month: 11,
    });
    expect(getMonthBoundaries({ year: 2028, month: 2 })).toEqual({
      monthStartIso: "2028-02-01",
      monthEndIso: "2028-02-29",
      daysInMonth: 29,
    });
  });

  it("mengekspansi rentang tanggal inklusif lintas bulan dengan akurat", () => {
    expect(expandInclusiveDateRange("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(expandInclusiveDateRange("2026-12-25", "2026-12-25")).toEqual([
      "2026-12-25",
    ]);
    expect(() =>
      expandInclusiveDateRange("2026-12-26", "2026-12-24")
    ).toThrow();
  });

  it("memprioritaskan special_rates > weekend_nights > weekday_price", () => {
    const specialMap = new Map<string, ScheduleSpecialRate>([
      [
        "2026-12-25",
        {
          id: VALID_UUID,
          room_id: null,
          rate_date: "2026-12-25",
          nightly_price: 3500000,
          label: "Peak Season Natal",
          updated_at: "2026-11-28T00:00:00Z",
        },
      ],
    ]);

    // 2026-12-25 adalah hari Jumat (weekend), tetap ditimpa tarif khusus
    expect(
      resolveEffectiveNightlyRate({
        isoDate: "2026-12-25",
        weekdayPrice: 1750000,
        weekendPrice: 2250000,
        weekendNights: [5, 6],
        specialRateMap: specialMap,
      })
    ).toEqual({
      rate_type: "special",
      label: "Peak Season Natal",
      price: 3500000,
    });

    // 2026-12-26 adalah hari Sabtu (6) -> tarif akhir pekan
    expect(
      resolveEffectiveNightlyRate({
        isoDate: "2026-12-26",
        weekdayPrice: 1750000,
        weekendPrice: 2250000,
        weekendNights: [5, 6],
        specialRateMap: specialMap,
      })
    ).toEqual({
      rate_type: "weekend",
      label: "Tarif Akhir Pekan",
      price: 2250000,
    });

    // 2026-12-28 adalah hari Senin (1) -> tarif hari biasa
    expect(
      resolveEffectiveNightlyRate({
        isoDate: "2026-12-28",
        weekdayPrice: 1750000,
        weekendPrice: 2250000,
        weekendNights: [5, 6],
        specialRateMap: specialMap,
      })
    ).toEqual({
      rate_type: "weekday",
      label: "Tarif Hari Biasa",
      price: 1750000,
    });
  });

  it("memetakan sel kalender dengan interval setengah-terbuka [check_in, check_out) dan [start_date, end_date)", () => {
    const booking: ScheduleActiveBooking = {
      id: VALID_UUID,
      booking_code: "VPR-2612-ABCD",
      customer_id: VALID_UUID,
      room_id: VALID_UUID,
      room_name_snapshot: "Kamar Standard (No. 1 & 2)",
      room_unit_id: VALID_UUID,
      room_unit_label_snapshot: "Kamar 1",
      guest_name: "Budi Santoso Pratama",
      guest_whatsapp: "6281234567890",
      check_in: "2026-12-10",
      check_out: "2026-12-12",
      nights_count: 2,
      guest_count: 6,
      status: "confirmed",
      total_amount: 4000000,
      dp_amount: 2000000,
      hold_expires_at: null,
      payment_summary: {
        verified_inflow: 2000000,
        verified_refund: 0,
        net_paid_amount: 2000000,
        remaining_amount: 2000000,
        overpaid_amount: 0,
        payment_badge: "DP Masuk",
        needs_refund: false,
      },
    };

    const blocked: ScheduleBlockedDate = {
      id: VALID_UUID,
      room_id: null,
      room_unit_id: null,
      start_date: "2026-12-15",
      end_date: "2026-12-17",
      nights_count: 2,
      reason: "Renovasi teras",
      created_at: "2026-11-28T00:00:00Z",
    };

    const special: ScheduleSpecialRate = {
      id: VALID_UUID,
      room_id: null,
      rate_date: "2026-12-11",
      nightly_price: 3000000,
      label: "Long Weekend",
      updated_at: "2026-11-28T00:00:00Z",
    };

    const cells = buildScheduleMonthDays({
      yearMonth: { year: 2026, month: 12 },
      todayIso: "2026-12-05",
      weekdayPrice: 1750000,
      weekendPrice: 2250000,
      weekendNights: [5, 6],
      bookings: [booking],
      blockedDates: [blocked],
      specialRates: [special],
    });

    const day10 = cells.find((c) => c?.isoDate === "2026-12-10");
    const day11 = cells.find((c) => c?.isoDate === "2026-12-11");
    const day12 = cells.find((c) => c?.isoDate === "2026-12-12");
    const day15 = cells.find((c) => c?.isoDate === "2026-12-15");
    const day17 = cells.find((c) => c?.isoDate === "2026-12-17");

    expect(day10?.booking?.booking_code).toBe("VPR-2612-ABCD");
    expect(day10?.bookings).toHaveLength(1);
    expect(day11?.booking?.booking_code).toBe("VPR-2612-ABCD");
    expect(day11?.specialRate?.label).toBe("Long Weekend");
    // 12 Des adalah tanggal check-out -> tidak memblokir malam 12 Des, namun tercatat sebagai checkingOutBooking
    expect(day12?.booking).toBeNull();
    expect(day12?.bookings).toHaveLength(0);
    expect(day12?.checkingOutBooking?.booking_code).toBe("VPR-2612-ABCD");
    expect(day12?.checkingOutBookings).toHaveLength(1);

    expect(day15?.blockedDates).toHaveLength(1);
    expect(day17?.blockedDates).toHaveLength(0);
  });

  it("menyimpan beberapa pemesanan simultan dari unit berbeda pada tanggal malam yang sama", () => {
    const unit2Id = "550e8400-e29b-41d4-a716-446655440001";
    const bookingUnit1: ScheduleActiveBooking = {
      id: VALID_UUID,
      booking_code: "VPR-2612-U001",
      customer_id: VALID_UUID,
      room_id: VALID_UUID,
      room_name_snapshot: "Kamar Standard (No. 1 & 2)",
      room_unit_id: VALID_UUID,
      room_unit_label_snapshot: "Kamar 1",
      guest_name: "Tamu Unit Satu",
      guest_whatsapp: "6281234567890",
      check_in: "2026-12-10",
      check_out: "2026-12-12",
      nights_count: 2,
      guest_count: 2,
      status: "confirmed",
      total_amount: 400000,
      dp_amount: 200000,
      hold_expires_at: null,
      payment_summary: {
        verified_inflow: 200000,
        verified_refund: 0,
        net_paid_amount: 200000,
        remaining_amount: 200000,
        overpaid_amount: 0,
        payment_badge: "DP Masuk",
        needs_refund: false,
      },
    };

    const bookingUnit2: ScheduleActiveBooking = {
      ...bookingUnit1,
      id: unit2Id,
      booking_code: "VPR-2612-U002",
      room_unit_id: unit2Id,
      room_unit_label_snapshot: "Kamar 2",
      guest_name: "Tamu Unit Dua",
    };

    const cells = buildScheduleMonthDays({
      yearMonth: { year: 2026, month: 12 },
      todayIso: "2026-12-05",
      weekdayPrice: 200000,
      weekendPrice: 200000,
      weekendNights: [5, 6],
      bookings: [bookingUnit1, bookingUnit2],
      blockedDates: [],
      specialRates: [],
    });

    const day10 = cells.find((c) => c?.isoDate === "2026-12-10");
    const day12 = cells.find((c) => c?.isoDate === "2026-12-12");

    expect(day10?.bookings.map((b) => b.room_unit_label_snapshot)).toEqual([
      "Kamar 1",
      "Kamar 2",
    ]);
    expect(day12?.bookings).toHaveLength(0);
    expect(day12?.checkingOutBookings).toHaveLength(2);
  });

  it("memendekkan nama tamu dan menghitung malam terakhir blokir secara akurat", () => {
    expect(formatGuestNameSnippet("Siti Rahmawati Wijaya", 14)).toBe("Siti R.");
    expect(formatGuestNameSnippet("Andi", 14)).toBe("Andi");
    expect(getBlockedInclusiveLastNight("2026-12-10", "2026-12-11")).toBe(
      "2026-12-10"
    );
    expect(getBlockedInclusiveLastNight("2026-12-10", "2026-12-13")).toBe(
      "2026-12-12"
    );
  });
});

describe("mapScheduleRpcError", () => {
  it("memetakan konflik pemesanan aktif dari create_blocked_date dan kode DB ke pesan Indonesia bersih", () => {
    const conflict = mapScheduleRpcError({
      code: "P0001",
      message:
        "DATE_CONFLICT: Tidak dapat memblokir tanggal karena bertabrakan dengan pemesanan aktif (VPR-2612-9999).",
    });
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) {
      expect(conflict.code).toBe("DATE_CONFLICT");
      expect(conflict.message).toContain("VPR-2612-9999");
    }

    const rls = mapScheduleRpcError({
      code: "42501",
      message: "new row violates row-level security policy",
    });
    expect(rls.ok).toBe(false);
    if (!rls.ok) {
      expect(rls.code).toBe("UNAUTHORIZED");
    }

    const unknown = mapScheduleRpcError({
      code: "XX000",
      message: "raw postgres internal detail",
    });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.code).toBe("INTERNAL_ERROR");
      expect(unknown.message).not.toContain("raw postgres");
    }
  });
});
