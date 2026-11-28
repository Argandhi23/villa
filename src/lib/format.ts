export const DEFAULT_LOCALE = "id-ID";
export const DEFAULT_TIMEZONE = "Asia/Jakarta";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Mem-parse string tanggal YYYY-MM-DD secara ketat (menolak tanggal kalender tidak valid seperti 2026-02-30)
 * menjadi Date UTC pada pukul 12:00:00 agar bebas dari pergeseran zona waktu.
 */
export function parseIsoDateStrict(isoDate: string): Date | null {
  const match = ISO_DATE_PATTERN.exec(isoDate.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Memformat angka menjadi Rupiah Indonesia tanpa desimal (contoh: "Rp 1.750.000").
 */
export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat(DEFAULT_LOCALE, {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(Math.abs(safeAmount))
    .replace(/\u00A0/g, " ");

  return safeAmount < 0 ? `-${formatted}` : formatted;
}

/**
 * Memformat angka bulat dengan pemisah ribuan lokal Indonesia (contoh: "1.250").
 */
export function formatNumberId(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(DEFAULT_LOCALE).format(safeValue);
}

/**
 * Memformat persentase lokal Indonesia (contoh: "75%" atau "75,5%").
 */
export function formatPercentageId(value: number, maxFractionDigits = 1): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat(DEFAULT_LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(safeValue);

  return `${formatted}%`;
}

export interface FormatDateOptions {
  includeWeekday?: boolean;
  shortMonth?: boolean;
  timeZone?: string;
}

/**
 * Memformat tanggal YYYY-MM-DD atau Date ke Bahasa Indonesia.
 * Tanggal YYYY-MM-DD diformat secara deterministik tanpa terpengaruh zona waktu mesin.
 */
export function formatDateId(
  dateInput: string | Date,
  options: FormatDateOptions = {}
): string {
  const {
    includeWeekday = false,
    shortMonth = false,
    timeZone = DEFAULT_TIMEZONE,
  } = options;

  const isIsoDateOnly =
    typeof dateInput === "string" && ISO_DATE_PATTERN.test(dateInput.trim());

  const date = isIsoDateOnly
    ? parseIsoDateStrict(dateInput)
    : dateInput instanceof Date
      ? dateInput
      : new Date(dateInput);

  if (!date || Number.isNaN(date.getTime())) {
    return typeof dateInput === "string" ? dateInput : "";
  }

  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    weekday: includeWeekday ? "long" : undefined,
    day: "numeric",
    month: shortMonth ? "short" : "long",
    year: "numeric",
    timeZone: isIsoDateOnly ? "UTC" : timeZone,
  }).format(date);
}

/**
 * Memformat rentang tanggal check-in dan check-out (contoh: "12 Des 2026 – 14 Des 2026").
 */
export function formatDateRangeId(
  checkIn: string,
  checkOut: string,
  options: { shortMonth?: boolean } = {}
): string {
  const shortMonth = options.shortMonth ?? true;
  return `${formatDateId(checkIn, { shortMonth })} – ${formatDateId(checkOut, { shortMonth })}`;
}

/**
 * Mengembalikan singkatan zona waktu Indonesia (WIB / WITA / WIT) dari IANA timezone.
 */
export function getIndonesianTimeZoneAbbr(
  timeZone?: string | null
): "WIB" | "WITA" | "WIT" {
  const normalized = timeZone?.trim();
  if (normalized === "Asia/Makassar" || normalized === "Asia/Ujung_Pandang") {
    return "WITA";
  }
  if (normalized === "Asia/Jayapura") {
    return "WIT";
  }
  return "WIB";
}

/**
 * Memformat timestamp lengkap ke zona waktu Indonesia (default WIB / Asia/Jakarta).
 * Contoh: "12 Des 2026, 14.30 WIB"
 */
export function formatDateTimeWib(
  dateInput: string | Date,
  timeZone = DEFAULT_TIMEZONE
): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return typeof dateInput === "string" ? dateInput : "";
  }

  const datePart = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(date);

  const timePart = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  }).format(date);

  return `${datePart}, ${timePart} ${getIndonesianTimeZoneAbbr(timeZone)}`;
}

/**
 * Mengembalikan tanggal hari ini dalam format YYYY-MM-DD berdasarkan zona waktu Asia/Jakarta.
 */
export function getTodayJakartaIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";

  return `${year}-${month}-${day}`;
}
