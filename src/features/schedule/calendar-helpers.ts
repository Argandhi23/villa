import {
  addDaysIso,
  buildMonthGrid,
  diffDaysIso,
  type YearMonth,
} from "@/features/availability/calendar-utils";
import type {
  EffectiveNightlyRate,
  ScheduleActiveBooking,
  ScheduleBlockedDate,
  ScheduleDayDetail,
  ScheduleSpecialRate,
} from "@/features/schedule/types";
import { parseIsoDateStrict } from "@/lib/format";

const MONTH_PARAM_PATTERN = /^(\d{4})-(\d{2})$/;

/**
 * Mem-parse parameter query `?bulan=YYYY-MM` secara aman; jatuh ke bulan hari ini
 * apabila kosong atau di luar rentang tahun wajar (2020..2100).
 */
export function parseMonthParam(
  rawParam: string | undefined,
  fallbackTodayIso: string
): YearMonth {
  const trimmed = rawParam?.trim() ?? "";
  const match = MONTH_PARAM_PATTERN.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (year >= 2020 && year <= 2100 && month >= 1 && month <= 12) {
      return { year, month };
    }
  }

  const parsedFallback = parseIsoDateStrict(fallbackTodayIso);
  if (parsedFallback) {
    return {
      year: parsedFallback.getUTCFullYear(),
      month: parsedFallback.getUTCMonth() + 1,
    };
  }

  const now = new Date();
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

export function formatYearMonthParam(ym: YearMonth): string {
  return `${ym.year}-${String(ym.month).padStart(2, "0")}`;
}

/**
 * Mengembalikan batas tanggal pertama dan terakhir (inklusif) dari sebuah bulan kalender.
 */
export function getMonthBoundaries(ym: YearMonth): {
  monthStartIso: string;
  monthEndIso: string;
  daysInMonth: number;
} {
  const daysInMonth = new Date(
    Date.UTC(ym.year, ym.month, 0, 12, 0, 0)
  ).getUTCDate();
  const prefix = formatYearMonthParam(ym);
  return {
    monthStartIso: `${prefix}-01`,
    monthEndIso: `${prefix}-${String(daysInMonth).padStart(2, "0")}`,
    daysInMonth,
  };
}

/**
 * Menghasilkan daftar seluruh tanggal ISO (inklusif) dari `startDate` hingga `endDate`.
 * Digunakan untuk penyimpanan rentang tarif tanggal khusus (`special_rates`).
 */
export function expandInclusiveDateRange(
  startDate: string,
  endDate: string,
  maxDays = 90
): string[] {
  const start = parseIsoDateStrict(startDate);
  const end = parseIsoDateStrict(endDate);
  if (!start || !end) {
    throw new Error("Format rentang tanggal tidak valid.");
  }

  const diff = diffDaysIso(startDate, endDate);
  if (diff < 0) {
    throw new Error("Tanggal akhir harus sama dengan atau setelah tanggal mulai.");
  }

  const totalDays = diff + 1;
  if (totalDays > maxDays) {
    throw new Error(`Rentang tanggal melebihi batas maksimal ${maxDays} hari.`);
  }

  const dates: string[] = [];
  for (let offset = 0; offset < totalDays; offset += 1) {
    dates.push(addDaysIso(startDate, offset));
  }
  return dates;
}

/**
 * Menghitung tarif efektif per malam untuk satu tanggal ISO:
 * Prioritas: special_rates > weekend_nights > weekday_price.
 */
export function resolveEffectiveNightlyRate(params: {
  isoDate: string;
  weekdayPrice: number;
  weekendPrice: number;
  weekendNights: readonly number[];
  specialRateMap: ReadonlyMap<string, ScheduleSpecialRate>;
}): EffectiveNightlyRate {
  const special = params.specialRateMap.get(params.isoDate);
  if (special) {
    return {
      rate_type: "special",
      label: special.label,
      price: special.nightly_price,
    };
  }

  const parsed = parseIsoDateStrict(params.isoDate);
  const dayOfWeek = parsed ? parsed.getUTCDay() : 0;
  if (params.weekendNights.includes(dayOfWeek)) {
    return {
      rate_type: "weekend",
      label: "Tarif Akhir Pekan",
      price: params.weekendPrice,
    };
  }

  return {
    rate_type: "weekday",
    label: "Tarif Hari Biasa",
    price: params.weekdayPrice,
  };
}

/**
 * Memendekkan nama tamu untuk potongan pill pada sel kalender agar tetap terbaca bersih.
 */
export function formatGuestNameSnippet(fullName: string, maxLength = 16): string {
  const cleaned = fullName.trim().replace(/\s+/g, " ");
  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  const parts = cleaned.split(" ");
  if (parts.length >= 2) {
    const first = parts[0];
    const secondInitial = parts[1]?.[0] ? `${parts[1][0].toUpperCase()}.` : "";
    const compact = `${first} ${secondInitial}`.trim();
    if (compact.length <= maxLength) {
      return compact;
    }
  }

  return `${cleaned.slice(0, Math.max(1, maxLength - 1)).trim()}…`;
}

/**
 * Memformat rentang blokir `[start_date, end_date)` menjadi keterangan tanggal malam inklusif
 * dan tanggal buka kembali untuk kejelasan pengelola.
 */
export function getBlockedInclusiveLastNight(
  startDate: string,
  endDate: string
): string {
  const nights = diffDaysIso(startDate, endDate);
  if (nights <= 1) {
    return startDate;
  }
  return addDaysIso(endDate, -1);
}

/**
 * Membangun peta detail harian lengkap untuk seluruh sel pada 1 bulan kalender Admin.
 * Menghormati interval setengah-terbuka `[check_in, check_out)` dan `[start_date, end_date)`.
 */
export function buildScheduleMonthDays(params: {
  yearMonth: YearMonth;
  todayIso: string;
  weekdayPrice: number;
  weekendPrice: number;
  weekendNights: readonly number[];
  bookings: readonly ScheduleActiveBooking[];
  blockedDates: readonly ScheduleBlockedDate[];
  specialRates: readonly ScheduleSpecialRate[];
  selectedRoomId?: string | null;
}): Array<ScheduleDayDetail | null> {
  const cells = buildMonthGrid(params.yearMonth);
  const specialRateMap = new Map<string, ScheduleSpecialRate>();
  // Prioritas: tarif khusus per kamar menimpa tarif khusus global (room_id === null)
  for (const sr of params.specialRates) {
    if (sr.room_id === null) {
      specialRateMap.set(sr.rate_date, sr);
    }
  }
  for (const sr of params.specialRates) {
    if (
      sr.room_id !== null &&
      (!params.selectedRoomId || sr.room_id === params.selectedRoomId)
    ) {
      specialRateMap.set(sr.rate_date, sr);
    }
  }

  return cells.map((cell) => {
    if (!cell) {
      return null;
    }

    const { isoDate, dayNumber } = cell;
    const specialRate = specialRateMap.get(isoDate) ?? null;
    const effectiveRate = resolveEffectiveNightlyRate({
      isoDate,
      weekdayPrice: params.weekdayPrice,
      weekendPrice: params.weekendPrice,
      weekendNights: params.weekendNights,
      specialRateMap,
    });

    const dayBookings = params.bookings.filter(
      (b) => b.check_in <= isoDate && isoDate < b.check_out
    );
    const booking = dayBookings[0] ?? null;

    const checkingOutBookings = params.bookings.filter(
      (b) => b.check_out === isoDate
    );
    const checkingOutBooking = checkingOutBookings[0] ?? null;

    const blockedDates = params.blockedDates.filter(
      (bd) => bd.start_date <= isoDate && isoDate < bd.end_date
    );

    return {
      isoDate,
      dayNumber,
      isPast: isoDate < params.todayIso,
      isToday: isoDate === params.todayIso,
      effectiveRate,
      specialRate,
      booking,
      bookings: dayBookings,
      checkingOutBooking,
      checkingOutBookings,
      blockedDates,
    };
  });
}
