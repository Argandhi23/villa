import { parseIsoDateStrict } from "@/lib/format";
import type {
  PrefillResolutionResult,
  UnavailableDateEntry,
} from "@/features/availability/types";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const INDONESIAN_WEEKDAY_SHORT = [
  "Min",
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
] as const;

const INDONESIAN_WEEKDAY_FULL = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

const INDONESIAN_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export interface YearMonth {
  year: number;
  month: number; // 1-12
}

export interface CalendarMonthCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function formatUtcDateToIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const parsed = parseIsoDateStrict(isoDate);
  if (!parsed) {
    throw new Error(`Tanggal ISO tidak valid: ${isoDate}`);
  }
  return formatUtcDateToIso(new Date(parsed.getTime() + days * MS_PER_DAY));
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const from = parseIsoDateStrict(fromIso);
  const to = parseIsoDateStrict(toIso);
  if (!from || !to) {
    return 0;
  }
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

export function getYearMonthFromIso(isoDate: string): YearMonth {
  const parsed = parseIsoDateStrict(isoDate);
  if (!parsed) {
    throw new Error(`Tanggal ISO tidak valid: ${isoDate}`);
  }
  return {
    year: parsed.getUTCFullYear(),
    month: parsed.getUTCMonth() + 1,
  };
}

export function addMonths(ym: YearMonth, delta: number): YearMonth {
  const totalMonths = ym.year * 12 + (ym.month - 1) + delta;
  const year = Math.floor(totalMonths / 12);
  const month = (totalMonths % 12) + 1;
  return { year, month };
}

export function compareYearMonth(a: YearMonth, b: YearMonth): number {
  if (a.year !== b.year) {
    return a.year - b.year;
  }
  return a.month - b.month;
}

export function formatMonthYearId(ym: YearMonth): string {
  const monthName = INDONESIAN_MONTHS[ym.month - 1] ?? "";
  return `${monthName} ${ym.year}`;
}

export function formatWeekendNightsLabel(
  weekendNights: readonly number[]
): string {
  const uniqueValid = Array.from(
    new Set(weekendNights.filter((day) => day >= 0 && day <= 6))
  );
  if (uniqueValid.length === 0) {
    return "Tidak ada";
  }

  const names = uniqueValid.map((day) => INDONESIAN_WEEKDAY_FULL[day]);
  if (names.length === 1) {
    return names[0];
  }
  if (names.length === 2) {
    return `${names[0]} & ${names[1]}`;
  }
  return `${names.slice(0, -1).join(", ")}, & ${names[names.length - 1]}`;
}

/**
 * Membangun sel kalender untuk 1 bulan (minggu dimulai hari Minggu, 0=Min..6=Sab).
 * Mengembalikan slot null di awal/akhir agar grid selalu sejajar 7 kolom.
 */
export function buildMonthGrid(ym: YearMonth): Array<CalendarMonthCell | null> {
  const firstDay = new Date(Date.UTC(ym.year, ym.month - 1, 1, 12, 0, 0));
  const daysInMonth = new Date(Date.UTC(ym.year, ym.month, 0, 12, 0, 0)).getUTCDate();
  const leadingBlanks = firstDay.getUTCDay();

  const cells: Array<CalendarMonthCell | null> = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const isoDate = `${ym.year}-${String(ym.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({
      isoDate,
      dayNumber: day,
      inCurrentMonth: true,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
}

/**
 * Mengelompokkan sel kalender 1 bulan menjadi array baris minggu (masing-masing 7 sel)
 * agar struktur WAI-ARIA `grid` -> `row` -> `gridcell` valid.
 */
export function chunkMonthCellsIntoWeeks(
  cells: ReadonlyArray<CalendarMonthCell | null>
): Array<Array<CalendarMonthCell | null>> {
  const weeks: Array<Array<CalendarMonthCell | null>> = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

/**
 * Menentukan apakah tanggal tidak tersedia pertama setelah `checkIn` benar-benar
 * dapat dipilih sebagai tanggal `check-out` (checkout-only), yaitu masih berada dalam
 * batas `maxNightsOnline` dan jendela `rangeTo + 1`.
 */
export function getSelectableCheckoutOnlyDate(params: {
  checkIn: string | null;
  checkOut: string | null;
  rangeTo: string;
  maxNightsOnline: number;
  nextUnavailableAfterCheckIn: string | null;
}): string | null {
  const {
    checkIn,
    checkOut,
    rangeTo,
    maxNightsOnline,
    nextUnavailableAfterCheckIn,
  } = params;

  if (!checkIn || checkOut || !nextUnavailableAfterCheckIn) {
    return null;
  }

  const maxCheckOutWindow = addDaysIso(rangeTo, 1);
  if (nextUnavailableAfterCheckIn > maxCheckOutWindow) {
    return null;
  }

  const nights = diffDaysIso(checkIn, nextUnavailableAfterCheckIn);
  if (nights < 1 || nights > maxNightsOnline) {
    return null;
  }

  return nextUnavailableAfterCheckIn;
}

/**
 * Mengembalikan bulan terakhir yang harus dapat diakses di kalender,
 * yakni bulan dari `rangeTo + 1` (tanggal check-out maksimal yang sah).
 */
export function getMaxNavigableMonth(rangeTo: string): YearMonth {
  return getYearMonthFromIso(addDaysIso(rangeTo, 1));
}

/**
 * Mencari tanggal tidak tersedia paling awal yang jatuh setelah `checkIn`.
 * Karena interval sewa adalah setengah-terbuka `[check_in, check_out)`,
 * tanggal ini tetap BOLEH dipilih sebagai `check_out` (check-out pagi hari sebelum tamu berikutnya check-in),
 * tetapi tanggal setelahnya tidak boleh dipilih sebagai `check_out` untuk `checkIn` ini.
 */
export function findNextUnavailableAfter(
  checkIn: string,
  unavailableDates: readonly UnavailableDateEntry[] | ReadonlySet<string>
): string | null {
  let earliest: string | null = null;

  if (Array.isArray(unavailableDates)) {
    for (const entry of unavailableDates) {
      if (entry.date > checkIn && (earliest === null || entry.date < earliest)) {
        earliest = entry.date;
      }
    }
    return earliest;
  }

  for (const date of unavailableDates as ReadonlySet<string>) {
    if (date > checkIn && (earliest === null || date < earliest)) {
      earliest = date;
    }
  }
  return earliest;
}

/**
 * Memeriksa apakah rentang setengah-terbuka `[checkIn, checkOut)` valid:
 * - checkIn >= todayIso dan checkIn <= rangeTo
 * - checkOut > checkIn dan checkOut <= addDaysIso(rangeTo, 1)
 * - jumlah malam 1..maxNightsOnline
 * - TIDAK ada malam di dalam [checkIn, checkOut) yang berada di `unavailableSet`
 *   (Catatan: checkOut sendiri BOLEH berada di `unavailableSet`!)
 */
export function isStayRangeAvailable(params: {
  checkIn: string;
  checkOut: string;
  todayIso: string;
  rangeTo: string;
  maxNightsOnline: number;
  unavailableSet: ReadonlySet<string>;
}): { ok: true; nightsCount: number } | { ok: false; reason: string } {
  const { checkIn, checkOut, todayIso, rangeTo, maxNightsOnline, unavailableSet } =
    params;

  const start = parseIsoDateStrict(checkIn);
  const end = parseIsoDateStrict(checkOut);
  if (!start || !end) {
    return { ok: false, reason: "Format tanggal tidak valid." };
  }

  if (checkIn < todayIso) {
    return {
      ok: false,
      reason: "Tanggal check-in tidak boleh sebelum hari ini.",
    };
  }

  const maxCheckOutWindow = addDaysIso(rangeTo, 1);
  if (checkIn > rangeTo || checkOut > maxCheckOutWindow) {
    return {
      ok: false,
      reason:
        "Tanggal berada di luar jendela ketersediaan pemesanan online (maksimal 12 bulan ke depan).",
    };
  }

  const nightsCount = diffDaysIso(checkIn, checkOut);
  if (nightsCount < 1) {
    return {
      ok: false,
      reason: "Tanggal check-out harus setelah tanggal check-in.",
    };
  }

  if (nightsCount > maxNightsOnline) {
    return {
      ok: false,
      reason: `Maksimal lama menginap per pemesanan online adalah ${maxNightsOnline} malam.`,
    };
  }

  for (let offset = 0; offset < nightsCount; offset += 1) {
    const nightIso = addDaysIso(checkIn, offset);
    if (unavailableSet.has(nightIso)) {
      return {
        ok: false,
        reason:
          "Rentang tanggal melintasi malam yang sudah dipesan atau diblokir.",
      };
    }
  }

  return { ok: true, nightsCount };
}

export interface DayCellEvaluation {
  isPast: boolean;
  isOutOfWindow: boolean;
  isUnavailable: boolean;
  isSelectableAsCheckOutOnly: boolean;
  isBeyondMaxStay: boolean;
  isBlockedByCrossing: boolean;
  isDisabled: boolean;
  isCheckIn: boolean;
  isCheckOut: boolean;
  isInRange: boolean;
  isInHoverPreview: boolean;
}

/**
 * Mengevaluasi status interaktif setiap sel tanggal pada kalender.
 */
export function evaluateCalendarDay(params: {
  isoDate: string;
  todayIso: string;
  rangeTo: string;
  maxNightsOnline: number;
  unavailableSet: ReadonlySet<string>;
  checkIn: string | null;
  checkOut: string | null;
  hoveredDate: string | null;
  nextUnavailableAfterCheckIn: string | null;
}): DayCellEvaluation {
  const {
    isoDate,
    todayIso,
    rangeTo,
    maxNightsOnline,
    unavailableSet,
    checkIn,
    checkOut,
    hoveredDate,
    nextUnavailableAfterCheckIn,
  } = params;

  const isPickingCheckOut = checkIn !== null && checkOut === null;
  const maxCheckOutWindow = addDaysIso(rangeTo, 1);

  const isPast = isoDate < todayIso;
  const isUnavailable = unavailableSet.has(isoDate);
  const isCheckIn = checkIn === isoDate;
  const isCheckOut = checkOut === isoDate;

  const maxCheckOutByNights =
    checkIn !== null ? addDaysIso(checkIn, maxNightsOnline) : null;

  const isOutOfWindow = isPickingCheckOut
    ? isoDate > maxCheckOutWindow
    : isoDate > rangeTo;

  const isBeyondMaxStay =
    isPickingCheckOut &&
    maxCheckOutByNights !== null &&
    isoDate > maxCheckOutByNights;

  const isBlockedByCrossing =
    isPickingCheckOut &&
    nextUnavailableAfterCheckIn !== null &&
    isoDate > nextUnavailableAfterCheckIn;

  // Tanggal unavailable tepat pada batas pertama setelah checkIn boleh dipilih sebagai check-out saja,
  // selama masih dalam batas maxNightsOnline dan jendela kalender.
  const isSelectableAsCheckOutOnly =
    isPickingCheckOut &&
    isUnavailable &&
    !isPast &&
    !isOutOfWindow &&
    !isBeyondMaxStay &&
    nextUnavailableAfterCheckIn === isoDate;

  const isDisabled =
    isPast ||
    isOutOfWindow ||
    isBeyondMaxStay ||
    isBlockedByCrossing ||
    (isUnavailable && !isSelectableAsCheckOutOnly);

  const isInRange =
    checkIn !== null &&
    checkOut !== null &&
    isoDate > checkIn &&
    isoDate < checkOut;

  const isInHoverPreview =
    isPickingCheckOut &&
    hoveredDate !== null &&
    hoveredDate > checkIn &&
    !isDisabled &&
    isoDate > checkIn &&
    isoDate <= hoveredDate &&
    (nextUnavailableAfterCheckIn === null ||
      hoveredDate <= nextUnavailableAfterCheckIn) &&
    (maxCheckOutByNights === null || hoveredDate <= maxCheckOutByNights);

  return {
    isPast,
    isOutOfWindow,
    isUnavailable,
    isSelectableAsCheckOutOnly,
    isBeyondMaxStay,
    isBlockedByCrossing,
    isDisabled,
    isCheckIn,
    isCheckOut,
    isInRange,
    isInHoverPreview,
  };
}

/**
 * Menghitung state (checkIn, checkOut) berikutnya saat tamu mengklik tanggal yang aktif.
 */
export function selectCalendarDate(params: {
  clickedIso: string;
  checkIn: string | null;
  checkOut: string | null;
  todayIso: string;
  rangeTo: string;
  maxNightsOnline: number;
  unavailableSet: ReadonlySet<string>;
}): { checkIn: string | null; checkOut: string | null } {
  const {
    clickedIso,
    checkIn,
    checkOut,
    todayIso,
    rangeTo,
    maxNightsOnline,
    unavailableSet,
  } = params;

  // Jika belum ada pilihan atau rentang sudah lengkap -> mulai pilih check-in baru
  if (!checkIn || (checkIn && checkOut)) {
    if (
      clickedIso < todayIso ||
      clickedIso > rangeTo ||
      unavailableSet.has(clickedIso)
    ) {
      return { checkIn, checkOut };
    }
    return { checkIn: clickedIso, checkOut: null };
  }

  // Klik ulang check-in yang sama -> reset pilihan
  if (clickedIso === checkIn) {
    return { checkIn: null, checkOut: null };
  }

  // Klik tanggal tersedia sebelum check-in -> pindahkan check-in ke tanggal lebih awal
  if (clickedIso < checkIn) {
    if (clickedIso < todayIso || unavailableSet.has(clickedIso)) {
      return { checkIn, checkOut };
    }
    return { checkIn: clickedIso, checkOut: null };
  }

  // Klik tanggal setelah check-in -> validasi sebagai check-out pada [checkIn, clickedIso)
  const validation = isStayRangeAvailable({
    checkIn,
    checkOut: clickedIso,
    todayIso,
    rangeTo,
    maxNightsOnline,
    unavailableSet,
  });

  if (!validation.ok) {
    return { checkIn, checkOut };
  }

  return { checkIn, checkOut: clickedIso };
}

function readSingleParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) {
    return value[0]?.trim();
  }
  return value?.trim();
}

/**
 * Memvalidasi dan menormalisasi prefill query string dari Quick Availability Bar:
 * `?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&guests=4`
 */
export function resolveBookingPrefill(params: {
  searchParams: Record<string, string | string[] | undefined>;
  todayIso: string;
  rangeTo: string;
  maxNightsOnline: number;
  maxGuests: number;
  unavailableSet: ReadonlySet<string>;
}): PrefillResolutionResult {
  const {
    searchParams,
    todayIso,
    rangeTo,
    maxNightsOnline,
    maxGuests,
    unavailableSet,
  } = params;

  const rawCheckIn =
    readSingleParam(searchParams.checkIn) ??
    readSingleParam(searchParams.check_in);
  const rawCheckOut =
    readSingleParam(searchParams.checkOut) ??
    readSingleParam(searchParams.check_out);
  const rawGuests =
    readSingleParam(searchParams.guests) ??
    readSingleParam(searchParams.guest_count);

  const defaultGuests = Math.min(2, Math.max(1, maxGuests));
  let guests = defaultGuests;
  if (rawGuests && /^\d+$/.test(rawGuests)) {
    const parsedGuests = Number.parseInt(rawGuests, 10);
    if (parsedGuests >= 1 && parsedGuests <= maxGuests) {
      guests = parsedGuests;
    } else if (parsedGuests > maxGuests) {
      guests = maxGuests;
    } else {
      guests = 1;
    }
  }

  if (!rawCheckIn && !rawCheckOut) {
    return { checkIn: null, checkOut: null, guests, notice: null };
  }

  // Hanya checkIn tanpa checkOut: boleh prefill checkIn saja bila tersedia
  if (rawCheckIn && !rawCheckOut) {
    const parsedIn = parseIsoDateStrict(rawCheckIn);
    if (
      !parsedIn ||
      rawCheckIn < todayIso ||
      rawCheckIn > rangeTo ||
      unavailableSet.has(rawCheckIn)
    ) {
      return {
        checkIn: null,
        checkOut: null,
        guests,
        notice:
          "Tanggal check-in yang dipilih sebelumnya tidak tersedia atau sudah terlewat. Silakan pilih tanggal lain di kalender.",
      };
    }

    return { checkIn: rawCheckIn, checkOut: null, guests, notice: null };
  }

  if (!rawCheckIn && rawCheckOut) {
    return { checkIn: null, checkOut: null, guests, notice: null };
  }

  const checkIn = rawCheckIn as string;
  const checkOut = rawCheckOut as string;

  const validation = isStayRangeAvailable({
    checkIn,
    checkOut,
    todayIso,
    rangeTo,
    maxNightsOnline,
    unavailableSet,
  });

  if (!validation.ok) {
    return {
      checkIn: null,
      checkOut: null,
      guests,
      notice: `Tanggal pilihan sebelumnya tidak dapat digunakan: ${validation.reason} Silakan pilih tanggal tersedia pada kalender.`,
    };
  }

  return {
    checkIn,
    checkOut,
    guests,
    notice: null,
  };
}
