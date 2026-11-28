import { z } from "zod";
import { addDaysIso, diffDaysIso } from "@/features/availability/calendar-utils";
import type {
  ReportExportFormat,
  ReportPeriodMode,
  ResolvedReportPeriod,
} from "@/features/reports/types";
import {
  formatDateId,
  formatDateRangeId,
  parseIsoDateStrict,
} from "@/lib/format";

/** Maksimal rentang 2 tahun penuh (termasuk tahun kabisat) per laporan/ekspor. */
export const MAX_REPORT_RANGE_DAYS = 732;

export const REPORT_PERIOD_MODES: readonly ReportPeriodMode[] = [
  "daily",
  "monthly",
  "yearly",
  "custom",
];

export const REPORT_PERIOD_MODE_LABEL: Record<ReportPeriodMode, string> = {
  daily: "Harian",
  monthly: "Bulanan",
  yearly: "Tahunan",
  custom: "Rentang Kustom",
};

export const REPORT_MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function getMonthDateRange(
  year: number,
  month: number
): { from: string; to: string } {
  const safeMonth = Math.max(1, Math.min(12, Math.trunc(month)));
  const lastDay = new Date(Date.UTC(year, safeMonth, 0, 12, 0, 0)).getUTCDate();
  return {
    from: `${year}-${pad2(safeMonth)}-01`,
    to: `${year}-${pad2(safeMonth)}-${pad2(lastDay)}`,
  };
}

export function getYearDateRange(year: number): { from: string; to: string } {
  return {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  };
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

function parseYearParam(raw: string, fallbackYear: number): number {
  if (!/^\d{4}$/.test(raw)) {
    return fallbackYear;
  }
  const parsed = Number.parseInt(raw, 10);
  if (parsed < 2000 || parsed > 2100) {
    return fallbackYear;
  }
  return parsed;
}

function parseMonthParam(raw: string, fallbackMonth: number): number {
  if (!/^\d{1,2}$/.test(raw)) {
    return fallbackMonth;
  }
  const parsed = Number.parseInt(raw, 10);
  if (parsed < 1 || parsed > 12) {
    return fallbackMonth;
  }
  return parsed;
}

/**
 * Menghasilkan label periode Bahasa Indonesia yang rapi dari sepasang tanggal ISO.
 */
export function formatReportPeriodLabelFromDates(
  from: string,
  to: string
): string {
  if (from === to) {
    return formatDateId(from);
  }

  const parsedFrom = parseIsoDateStrict(from);
  const parsedTo = parseIsoDateStrict(to);
  if (parsedFrom && parsedTo) {
    const startYear = parsedFrom.getUTCFullYear();
    const startMonth = parsedFrom.getUTCMonth() + 1;
    const startDay = parsedFrom.getUTCDate();
    const endYear = parsedTo.getUTCFullYear();
    const endMonth = parsedTo.getUTCMonth() + 1;
    const endDay = parsedTo.getUTCDate();

    if (
      startYear === endYear &&
      startMonth === 1 &&
      startDay === 1 &&
      endMonth === 12 &&
      endDay === 31
    ) {
      return `Tahun ${startYear}`;
    }

    const lastDayOfStartMonth = new Date(
      Date.UTC(startYear, startMonth, 0, 12, 0, 0)
    ).getUTCDate();
    if (
      startYear === endYear &&
      startMonth === endMonth &&
      startDay === 1 &&
      endDay === lastDayOfStartMonth
    ) {
      const monthName =
        REPORT_MONTH_OPTIONS[startMonth - 1]?.label ?? String(startMonth);
      return `${monthName} ${startYear}`;
    }
  }

  return formatDateRangeId(from, to, { shortMonth: true });
}

/**
 * Menormalisasi parameter URL halaman `/admin/laporan` menjadi periode tanggal
 * tervalidasi untuk 4 mode: Harian, Bulanan (default), Tahunan, dan Rentang Kustom.
 */
export function resolveReportPeriod(
  rawParams: {
    mode?: string | string[];
    date?: string | string[];
    month?: string | string[];
    year?: string | string[];
    from?: string | string[];
    to?: string | string[];
  },
  todayIso: string
): ResolvedReportPeriod {
  const todayDate = parseIsoDateStrict(todayIso) ?? new Date();
  const defaultYear = todayDate.getUTCFullYear();
  const defaultMonth = todayDate.getUTCMonth() + 1;

  const rawMode = readSingleParam(rawParams.mode).trim();
  const rawDate = readSingleParam(rawParams.date).trim();
  const rawMonth = readSingleParam(rawParams.month).trim();
  const rawYear = readSingleParam(rawParams.year).trim();
  const rawFrom = readSingleParam(rawParams.from).trim();
  const rawTo = readSingleParam(rawParams.to).trim();

  let mode: ReportPeriodMode;
  if (REPORT_PERIOD_MODES.includes(rawMode as ReportPeriodMode)) {
    mode = rawMode as ReportPeriodMode;
  } else if (
    rawFrom &&
    rawTo &&
    parseIsoDateStrict(rawFrom) &&
    parseIsoDateStrict(rawTo)
  ) {
    mode = "custom";
  } else {
    mode = "monthly";
  }

  const year = parseYearParam(rawYear, defaultYear);
  const month = parseMonthParam(rawMonth, defaultMonth);
  const date = parseIsoDateStrict(rawDate) ? rawDate : todayIso;

  if (mode === "daily") {
    return {
      mode: "daily",
      from: date,
      to: date,
      date,
      month,
      year,
      periodLabel: formatDateId(date),
      rangeNotice: null,
    };
  }

  if (mode === "yearly") {
    const range = getYearDateRange(year);
    return {
      mode: "yearly",
      from: range.from,
      to: range.to,
      date,
      month,
      year,
      periodLabel: `Tahun ${year}`,
      rangeNotice: null,
    };
  }

  if (mode === "custom") {
    const defaultRange = getMonthDateRange(defaultYear, defaultMonth);
    let from = parseIsoDateStrict(rawFrom) ? rawFrom : defaultRange.from;
    let to = parseIsoDateStrict(rawTo) ? rawTo : defaultRange.to;
    let rangeNotice: string | null = null;

    if (from > to) {
      const temp = from;
      from = to;
      to = temp;
      rangeNotice =
        "Tanggal mulai lebih akhir dari tanggal selesai, sehingga rentang otomatis diurutkan.";
    }

    const inclusiveDays = diffDaysIso(from, to) + 1;
    if (inclusiveDays > MAX_REPORT_RANGE_DAYS) {
      to = addDaysIso(from, MAX_REPORT_RANGE_DAYS - 1);
      rangeNotice = `Rentang laporan dibatasi maksimal ${MAX_REPORT_RANGE_DAYS} hari (2 tahun) dalam satu tampilan.`;
    }

    return {
      mode: "custom",
      from,
      to,
      date,
      month,
      year,
      periodLabel: formatReportPeriodLabelFromDates(from, to),
      rangeNotice,
    };
  }

  // Default: monthly
  const monthRange = getMonthDateRange(year, month);
  const monthName = REPORT_MONTH_OPTIONS[month - 1]?.label ?? String(month);
  return {
    mode: "monthly",
    from: monthRange.from,
    to: monthRange.to,
    date,
    month,
    year,
    periodLabel: `${monthName} ${year}`,
    rangeNotice: null,
  };
}

export function buildAdminReportHref(params: {
  mode: ReportPeriodMode;
  date?: string;
  month?: number;
  year?: number;
  from?: string;
  to?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("mode", params.mode);

  if (params.mode === "daily" && params.date) {
    qs.set("date", params.date);
  } else if (params.mode === "monthly") {
    if (params.year) qs.set("year", String(params.year));
    if (params.month) qs.set("month", String(params.month));
  } else if (params.mode === "yearly") {
    if (params.year) qs.set("year", String(params.year));
  } else if (params.mode === "custom") {
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
  }

  return `/admin/laporan?${qs.toString()}`;
}

export function buildReportExportHref(params: {
  from: string;
  to: string;
  format: ReportExportFormat;
}): string {
  const qs = new URLSearchParams({
    from: params.from,
    to: params.to,
    format: params.format,
  });
  return `/api/admin/reports/export?${qs.toString()}`;
}

export function buildReportExportFilename(
  from: string,
  to: string,
  format: ReportExportFormat
): string {
  const safeFrom = from.replace(/[^0-9-]/g, "");
  const safeTo = to.replace(/[^0-9-]/g, "");
  return `laporan-pondok-rummi-${safeFrom}-sd-${safeTo}.${format}`;
}

const strictIsoDateSchema = (label: string) =>
  z
    .string({ message: `${label} wajib diisi dalam format YYYY-MM-DD.` })
    .trim()
    .refine(
      (value) => parseIsoDateStrict(value) !== null,
      `${label} tidak valid. Gunakan format YYYY-MM-DD.`
    );

export const reportExportQuerySchema = z
  .object({
    from: strictIsoDateSchema("Tanggal mulai (from)"),
    to: strictIsoDateSchema("Tanggal selesai (to)"),
    format: z
      .enum(["xlsx", "csv"], {
        message: "Format ekspor harus berupa xlsx atau csv.",
      })
      .default("xlsx"),
  })
  .superRefine((data, ctx) => {
    if (parseIsoDateStrict(data.from) && parseIsoDateStrict(data.to)) {
      if (data.to < data.from) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message:
            "Tanggal selesai (to) tidak boleh lebih awal dari tanggal mulai (from).",
        });
        return;
      }

      const inclusiveDays = diffDaysIso(data.from, data.to) + 1;
      if (inclusiveDays > MAX_REPORT_RANGE_DAYS) {
        ctx.addIssue({
          code: "custom",
          path: ["to"],
          message: `Rentang tanggal laporan maksimal ${MAX_REPORT_RANGE_DAYS} hari (2 tahun) per ekspor.`,
        });
      }
    }
  });

export type ReportExportQueryInput = z.input<typeof reportExportQuerySchema>;
