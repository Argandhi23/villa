import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  buildFinancialReportCsv,
  escapeCsvCell,
  neutralizeSpreadsheetFormula,
} from "@/features/reports/csv";
import {
  buildFinancialReportWorkbookBuffer,
  EXCEL_RUPIAH_FORMAT,
} from "@/features/reports/excel";
import {
  buildReportExportFilename,
  formatReportPeriodLabelFromDates,
  MAX_REPORT_RANGE_DAYS,
  reportExportQuerySchema,
  resolveReportPeriod,
} from "@/features/reports/schemas";
import type { FinancialReportData } from "@/features/reports/types";

const SAMPLE_REPORT: FinancialReportData = {
  villaName: "Villa",
  villaAddress: "Jl. Tropis Damai No. 12, Bogor",
  timeZone: "Asia/Jakarta",
  generatedAtIso: "2026-11-28T07:30:00.000Z",
  summary: {
    period_start: "2026-11-01",
    period_end: "2026-11-30",
    total_period_nights: 30,
    verified_inflow: 6_250_000,
    verified_refund: 500_000,
    verified_cash_received: 5_750_000,
    booking_count: 2,
    gross_booking_value: 7_500_000,
    occupied_nights: 4,
    occupancy_rate: 13.33,
    outstanding_balance: 1_750_000,
  },
  bookings: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      booking_code: "VPR-2611-0001",
      guest_name: "Budi Santoso",
      guest_whatsapp: "6281234567890",
      check_in: "2026-11-05",
      check_out: "2026-11-07",
      nights_count: 2,
      guest_count: 6,
      status: "completed",
      source: "website",
      subtotal_amount: 4_000_000,
      discount_amount: 250_000,
      extra_charge_amount: 250_000,
      total_amount: 4_000_000,
      dp_amount: 1_875_000,
      net_paid_amount: 4_000_000,
      remaining_amount: 0,
      overpaid_amount: 0,
      payment_badge: "Lunas",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      booking_code: "VPR-2611-0002",
      guest_name: "=HYPERLINK(\"http://evil\",\"Siti\")",
      guest_whatsapp: "6281299998888",
      check_in: "2026-11-20",
      check_out: "2026-11-22",
      nights_count: 2,
      guest_count: 4,
      status: "confirmed",
      source: "admin_manual",
      subtotal_amount: 3_500_000,
      discount_amount: 0,
      extra_charge_amount: 0,
      total_amount: 3_500_000,
      dp_amount: 1_750_000,
      net_paid_amount: 1_750_000,
      remaining_amount: 1_750_000,
      overpaid_amount: 0,
      payment_badge: "DP Masuk",
    },
  ],
  payments: [
    {
      id: "33333333-3333-4333-8333-333333333333",
      booking_id: "11111111-1111-4111-8111-111111111111",
      booking_code: "VPR-2611-0001",
      guest_name: "Budi Santoso",
      booking_status: "completed",
      payment_type: "pelunasan",
      payment_method: "Transfer Bank",
      payment_date: "2026-11-05",
      amount: 4_500_000,
      signed_amount: 4_500_000,
      admin_notes: "Lunas penuh, termasuk deposit awal",
      verified_at: "2026-11-05T04:00:00.000Z",
    },
    {
      id: "44444444-4444-4444-8444-444444444444",
      booking_id: "11111111-1111-4111-8111-111111111111",
      booking_code: "VPR-2611-0001",
      guest_name: "Budi Santoso",
      booking_status: "completed",
      payment_type: "refund",
      payment_method: "Transfer Bank",
      payment_date: "2026-11-07",
      amount: 500_000,
      signed_amount: -500_000,
      admin_notes: "Pengembalian kelebihan transfer",
      verified_at: "2026-11-07T06:00:00.000Z",
    },
    {
      id: "55555555-5555-4555-8555-555555555555",
      booking_id: "22222222-2222-4222-8222-222222222222",
      booking_code: "VPR-2611-0002",
      guest_name: "=HYPERLINK(\"http://evil\",\"Siti\")",
      booking_status: "confirmed",
      payment_type: "dp",
      payment_method: "QRIS",
      payment_date: "2026-11-18",
      amount: 1_750_000,
      signed_amount: 1_750_000,
      admin_notes: "+SUM(A1:A2)",
      verified_at: "2026-11-18T09:00:00.000Z",
    },
  ],
};

describe("resolveReportPeriod & reportExportQuerySchema", () => {
  it("menyelesaikan mode harian, bulanan (termasuk tahun kabisat), tahunan, dan kustom", () => {
    const defaultMonthly = resolveReportPeriod({}, "2026-11-28");
    expect(defaultMonthly.mode).toBe("monthly");
    expect(defaultMonthly.from).toBe("2026-11-01");
    expect(defaultMonthly.to).toBe("2026-11-30");
    expect(defaultMonthly.periodLabel).toBe("November 2026");

    const leapMonthly = resolveReportPeriod(
      { mode: "monthly", year: "2028", month: "2" },
      "2026-11-28"
    );
    expect(leapMonthly.from).toBe("2028-02-01");
    expect(leapMonthly.to).toBe("2028-02-29");

    const daily = resolveReportPeriod(
      { mode: "daily", date: "2026-11-15" },
      "2026-11-28"
    );
    expect(daily.from).toBe("2026-11-15");
    expect(daily.to).toBe("2026-11-15");

    const yearly = resolveReportPeriod(
      { mode: "yearly", year: "2026" },
      "2026-11-28"
    );
    expect(yearly.from).toBe("2026-01-01");
    expect(yearly.to).toBe("2026-12-31");
    expect(yearly.periodLabel).toBe("Tahun 2026");
  });

  it("menukar tanggal terbalik dan membatasi rentang kustom melebihi batas maksimal", () => {
    const inverted = resolveReportPeriod(
      { mode: "custom", from: "2026-11-25", to: "2026-11-10" },
      "2026-11-28"
    );
    expect(inverted.from).toBe("2026-11-10");
    expect(inverted.to).toBe("2026-11-25");
    expect(inverted.rangeNotice).toBeTruthy();

    const tooLong = resolveReportPeriod(
      { mode: "custom", from: "2024-01-01", to: "2028-01-01" },
      "2026-11-28"
    );
    expect(tooLong.rangeNotice).toContain(String(MAX_REPORT_RANGE_DAYS));
  });

  it("memvalidasi query ekspor API secara ketat", () => {
    expect(
      reportExportQuerySchema.safeParse({
        from: "2026-11-01",
        to: "2026-11-30",
        format: "xlsx",
      }).success
    ).toBe(true);

    expect(
      reportExportQuerySchema.safeParse({
        from: "2026-11-30",
        to: "2026-11-01",
        format: "csv",
      }).success
    ).toBe(false);

    expect(
      reportExportQuerySchema.safeParse({
        from: "2026-02-30",
        to: "2026-03-01",
        format: "xlsx",
      }).success
    ).toBe(false);

    expect(
      reportExportQuerySchema.safeParse({
        from: "2024-01-01",
        to: "2027-01-01",
        format: "xlsx",
      }).success
    ).toBe(false);

    expect(
      reportExportQuerySchema.safeParse({
        from: "2026-11-01",
        to: "2026-11-30",
        format: "pdf",
      }).success
    ).toBe(false);

    expect(buildReportExportFilename("2026-11-01", "2026-11-30", "xlsx")).toBe(
      "laporan-villa-2026-11-01-sd-2026-11-30.xlsx"
    );
    expect(formatReportPeriodLabelFromDates("2026-11-01", "2026-11-30")).toBe(
      "November 2026"
    );
  });
});

describe("CSV builder & spreadsheet formula sanitization", () => {
  it("menetralkan potensi formula injection pada teks namun menjaga angka negatif tetap numerik", () => {
    expect(neutralizeSpreadsheetFormula("=CMD()")).toBe("'=CMD()");
    expect(neutralizeSpreadsheetFormula("+1+1")).toBe("'+1+1");
    expect(neutralizeSpreadsheetFormula("-2+3")).toBe("'-2+3");
    expect(neutralizeSpreadsheetFormula("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(neutralizeSpreadsheetFormula("Budi Santoso")).toBe("Budi Santoso");

    expect(escapeCsvCell(-500_000)).toBe("-500000");
    expect(escapeCsvCell('Budi, "VIP"')).toBe('"Budi, ""VIP"""');
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  });

  it("menghasilkan CSV ber-UTF-8 BOM dengan ringkasan KPI, pemesanan, dan pembayaran", () => {
    const csv = buildFinancialReportCsv(SAMPLE_REPORT, "November 2026");

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("RINGKASAN KPI PERIODE");
    expect(csv).toContain("Pendapatan Kas Diterima (Rp),5750000");
    expect(csv).toContain("PEMESANAN PERIODE TERKAIT");
    expect(csv).toContain("VPR-2611-0001");
    expect(csv).toContain("TRANSAKSI PEMBAYARAN TERVERIFIKASI");
    expect(csv).toContain("-500000");
    // Formula injection pada nama tamu dan catatan dinetralkan
    expect(csv).toContain("\'=HYPERLINK");
    expect(csv).toContain("'+SUM(A1:A2)");
  });
});

describe("Excel (.xlsx) builder", () => {
  it("menghasilkan file Excel valid dengan 3 worksheet (Ringkasan, Pemesanan, Pembayaran) dan format Rupiah", async () => {
    const buffer = await buildFinancialReportWorkbookBuffer(
      SAMPLE_REPORT,
      "November 2026"
    );
    expect(buffer.byteLength).toBeGreaterThan(1000);

    const parsedWorkbook = new ExcelJS.Workbook();
    await parsedWorkbook.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(parsedWorkbook.worksheets.map((ws) => ws.name)).toEqual([
      "Ringkasan",
      "Pemesanan",
      "Pembayaran",
    ]);

    const summarySheet = parsedWorkbook.getWorksheet("Ringkasan");
    expect(summarySheet).toBeDefined();
    expect(summarySheet?.getCell("A1").value).toContain("Villa");
    expect(summarySheet?.getCell("B7").value).toBe(5_750_000);
    expect(summarySheet?.getCell("B7").numFmt).toBe(EXCEL_RUPIAH_FORMAT);

    const bookingsSheet = parsedWorkbook.getWorksheet("Pemesanan");
    expect(bookingsSheet?.rowCount).toBe(4); // 1 header + 2 rows + 1 total row
    expect(bookingsSheet?.getCell("A2").value).toBe("VPR-2611-0001");
    expect(bookingsSheet?.getCell("B1").value).toBe("Tipe Kamar");
    expect(bookingsSheet?.getCell("C3").value).toBe(
      '\'=HYPERLINK("http://evil","Siti")'
    );
    expect(bookingsSheet?.getCell("N2").numFmt).toBe(EXCEL_RUPIAH_FORMAT);
    expect(bookingsSheet?.getCell("N4").value).toBe(7_500_000);

    const paymentsSheet = parsedWorkbook.getWorksheet("Pembayaran");
    expect(paymentsSheet?.rowCount).toBe(5); // 1 header + 3 rows + 1 total row
    expect(paymentsSheet?.getCell("H3").value).toBe(-500_000);
    expect(paymentsSheet?.getCell("H5").value).toBe(5_750_000);
    expect(paymentsSheet?.getCell("H5").numFmt).toBe(EXCEL_RUPIAH_FORMAT);
    expect(paymentsSheet?.getCell("I4").value).toBe("'+SUM(A1:A2)");
  });
});
