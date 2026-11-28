import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  addMonths,
  buildMonthGrid,
  chunkMonthCellsIntoWeeks,
  evaluateCalendarDay,
  findNextUnavailableAfter,
  formatWeekendNightsLabel,
  getMaxNavigableMonth,
  getSelectableCheckoutOnlyDate,
  isStayRangeAvailable,
  resolveBookingPrefill,
  selectCalendarDate,
} from "@/features/availability/calendar-utils";

describe("calendar-utils", () => {
  const todayIso = "2026-11-28";
  const rangeTo = "2027-11-28";
  const maxNightsOnline = 30;
  // Booking tamu lain pada [2026-12-10, 2026-12-12) -> malam 10 & 11 tidak tersedia
  // Blocked date pada [2026-12-20, 2026-12-21) -> malam 20 tidak tersedia
  const unavailableSet = new Set(["2026-12-10", "2026-12-11", "2026-12-20"]);

  it("membangun grid bulan sejajar 7 kolom dengan tanggal akurat (termasuk tahun kabisat / bukan kabisat)", () => {
    const feb2027 = buildMonthGrid({ year: 2027, month: 2 });
    const realDays = feb2027.filter((cell) => cell !== null);
    expect(feb2027.length % 7).toBe(0);
    expect(realDays).toHaveLength(28);
    expect(realDays[0]?.isoDate).toBe("2027-02-01");
    expect(realDays[27]?.isoDate).toBe("2027-02-28");
  });

  it("memblokir tanggal lampau dan tanggal terpesan untuk check-in", () => {
    const pastEval = evaluateCalendarDay({
      isoDate: "2026-11-27",
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
      checkIn: null,
      checkOut: null,
      hoveredDate: null,
      nextUnavailableAfterCheckIn: null,
    });
    expect(pastEval.isPast).toBe(true);
    expect(pastEval.isDisabled).toBe(true);

    const bookedEval = evaluateCalendarDay({
      isoDate: "2026-12-10",
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
      checkIn: null,
      checkOut: null,
      hoveredDate: null,
      nextUnavailableAfterCheckIn: null,
    });
    expect(bookedEval.isUnavailable).toBe(true);
    expect(bookedEval.isDisabled).toBe(true);
    expect(bookedEval.isSelectableAsCheckOutOnly).toBe(false);
  });

  it("mengizinkan check_out jatuh tepat pada hari check_in tamu lain ([check_in, check_out))", () => {
    const checkIn = "2026-12-08";
    const nextUnavail = findNextUnavailableAfter(checkIn, unavailableSet);
    expect(nextUnavail).toBe("2026-12-10");

    // 2026-12-10 boleh dipilih sebagai check-out saja saat checkIn = 2026-12-08
    const dec10Eval = evaluateCalendarDay({
      isoDate: "2026-12-10",
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
      checkIn,
      checkOut: null,
      hoveredDate: "2026-12-10",
      nextUnavailableAfterCheckIn: nextUnavail,
    });
    expect(dec10Eval.isUnavailable).toBe(true);
    expect(dec10Eval.isSelectableAsCheckOutOnly).toBe(true);
    expect(dec10Eval.isDisabled).toBe(false);
    expect(dec10Eval.isInHoverPreview).toBe(true);

    // Memilih 2026-12-10 sebagai check-out menghasilkan rentang valid [2026-12-08, 2026-12-10)
    const next = selectCalendarDate({
      clickedIso: "2026-12-10",
      checkIn,
      checkOut: null,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
    });
    expect(next).toEqual({ checkIn: "2026-12-08", checkOut: "2026-12-10" });

    // Validasi range [2026-12-08, 2026-12-10) -> 2 malam (8 & 9), lulus
    const check = isStayRangeAvailable({
      checkIn: "2026-12-08",
      checkOut: "2026-12-10",
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
    });
    expect(check).toEqual({ ok: true, nightsCount: 2 });
  });

  it("mencegah rentang melintasi tanggal tidak tersedia", () => {
    const checkIn = "2026-12-08";
    const nextUnavail = findNextUnavailableAfter(checkIn, unavailableSet);

    // 2026-12-12 melintasi 2026-12-10 & 2026-12-11 -> harus disabled
    const dec12Eval = evaluateCalendarDay({
      isoDate: "2026-12-12",
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
      checkIn,
      checkOut: null,
      hoveredDate: null,
      nextUnavailableAfterCheckIn: nextUnavail,
    });
    expect(dec12Eval.isBlockedByCrossing).toBe(true);
    expect(dec12Eval.isDisabled).toBe(true);

    // selectCalendarDate juga menolak rentang yang melintasi tanggal tidak tersedia
    const attempted = selectCalendarDate({
      clickedIso: "2026-12-12",
      checkIn,
      checkOut: null,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
    });
    expect(attempted).toEqual({ checkIn: "2026-12-08", checkOut: null });
  });

  it("memungkinkan check-in tepat pada tanggal check-out tamu sebelumnya", () => {
    // Tamu A: [2026-12-10, 2026-12-12) -> 2026-12-12 tidak ada di unavailableSet
    const selected = selectCalendarDate({
      clickedIso: "2026-12-12",
      checkIn: null,
      checkOut: null,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
    });
    expect(selected).toEqual({ checkIn: "2026-12-12", checkOut: null });
  });

  it("membatasi lama menginap maksimal sesuai maxNightsOnline", () => {
    const checkIn = "2027-01-01";
    const tooLongCheckOut = addDaysIso(checkIn, 31); // 31 malam (> 30)

    const evalTooLong = evaluateCalendarDay({
      isoDate: tooLongCheckOut,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
      checkIn,
      checkOut: null,
      hoveredDate: null,
      nextUnavailableAfterCheckIn: null,
    });
    expect(evalTooLong.isBeyondMaxStay).toBe(true);
    expect(evalTooLong.isDisabled).toBe(true);

    const exact30 = addDaysIso(checkIn, 30);
    const eval30 = evaluateCalendarDay({
      isoDate: exact30,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
      checkIn,
      checkOut: null,
      hoveredDate: null,
      nextUnavailableAfterCheckIn: null,
    });
    expect(eval30.isDisabled).toBe(false);
  });

  it("mendukung klik tanggal lebih awal saat memilih check-out dan klik ulang check-in untuk reset", () => {
    const movedEarlier = selectCalendarDate({
      clickedIso: "2026-12-05",
      checkIn: "2026-12-08",
      checkOut: null,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
    });
    expect(movedEarlier).toEqual({ checkIn: "2026-12-05", checkOut: null });

    const cleared = selectCalendarDate({
      clickedIso: "2026-12-08",
      checkIn: "2026-12-08",
      checkOut: null,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
    });
    expect(cleared).toEqual({ checkIn: null, checkOut: null });
  });

  it("memvalidasi prefill query string (?checkIn&checkOut&guests) dengan ketat", () => {
    // Prefill valid termasuk check-out jatuh di check-in tamu lain
    const valid = resolveBookingPrefill({
      searchParams: {
        checkIn: "2026-12-08",
        checkOut: "2026-12-10",
        guests: "6",
      },
      todayIso,
      rangeTo,
      maxNightsOnline,
      maxGuests: 10,
      unavailableSet,
    });
    expect(valid).toEqual({
      checkIn: "2026-12-08",
      checkOut: "2026-12-10",
      guests: 6,
      notice: null,
    });

    // Prefill bentrok dengan tanggal terpesan -> ditolak + notice ramah
    const conflict = resolveBookingPrefill({
      searchParams: {
        checkIn: "2026-12-09",
        checkOut: "2026-12-12",
        guests: "15", // di-clamp ke maxGuests = 10
      },
      todayIso,
      rangeTo,
      maxNightsOnline,
      maxGuests: 10,
      unavailableSet,
    });
    expect(conflict.checkIn).toBeNull();
    expect(conflict.checkOut).toBeNull();
    expect(conflict.guests).toBe(10);
    expect(conflict.notice).toContain("melintasi malam yang sudah dipesan");

    // Prefill tanggal lampau -> ditolak + notice ramah
    const past = resolveBookingPrefill({
      searchParams: {
        checkIn: "2026-11-20",
        checkOut: "2026-11-22",
      },
      todayIso,
      rangeTo,
      maxNightsOnline,
      maxGuests: 10,
      unavailableSet,
    });
    expect(past.checkIn).toBeNull();
    expect(past.notice).toContain("tidak boleh sebelum hari ini");
  });

  it("menformat label malam akhir pekan & navigasi bulan lintas tahun secara akurat", () => {
    expect(formatWeekendNightsLabel([5, 6])).toBe("Jumat & Sabtu");
    expect(formatWeekendNightsLabel([6, 0])).toBe("Sabtu & Minggu");
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({
      year: 2027,
      month: 1,
    });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({
      year: 2026,
      month: 12,
    });
  });

  it("mengelompokkan sel bulan menjadi baris 7 hari, menjaga batas checkout-only dalam maxNightsOnline, dan membuka bulan check-out saat rangeTo jatuh di akhir bulan", () => {
    const weeks = chunkMonthCellsIntoWeeks(
      buildMonthGrid({ year: 2026, month: 12 })
    );
    expect(weeks.length).toBeGreaterThanOrEqual(4);
    expect(weeks.every((week) => week.length === 7)).toBe(true);

    // Tanggal tidak tersedia yang > 30 malam setelah check-in TIDAK boleh ditandai checkout-only
    expect(
      getSelectableCheckoutOnlyDate({
        checkIn: "2027-01-01",
        checkOut: null,
        rangeTo,
        maxNightsOnline: 30,
        nextUnavailableAfterCheckIn: "2027-02-15",
      })
    ).toBeNull();

    // Tanggal tidak tersedia tepat 2 malam setelah check-in BOLEH ditandai checkout-only
    expect(
      getSelectableCheckoutOnlyDate({
        checkIn: "2026-12-18",
        checkOut: null,
        rangeTo,
        maxNightsOnline: 30,
        nextUnavailableAfterCheckIn: "2026-12-20",
      })
    ).toBe("2026-12-20");

    // Saat rangeTo jatuh di akhir bulan (30 Nov 2027 / 31 Des 2027), bulan berikutnya harus bisa diakses untuk check-out (rangeTo + 1)
    expect(getMaxNavigableMonth("2027-11-30")).toEqual({
      year: 2027,
      month: 12,
    });
    expect(getMaxNavigableMonth("2027-12-31")).toEqual({
      year: 2028,
      month: 1,
    });
    expect(getMaxNavigableMonth("2027-11-28")).toEqual({
      year: 2027,
      month: 11,
    });
  });
});
