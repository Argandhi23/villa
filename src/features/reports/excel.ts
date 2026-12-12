import ExcelJS from "exceljs";
import {
  BOOKING_STATUS_META,
  PAYMENT_TYPE_LABEL,
} from "@/components/shared/status-badge";
import { neutralizeSpreadsheetFormula } from "@/features/reports/csv";
import type { FinancialReportData } from "@/features/reports/types";
import { formatDateTimeWib } from "@/lib/format";

export const EXCEL_RUPIAH_FORMAT = '"Rp" #,##0';
const EXCEL_INTEGER_FORMAT = "#,##0";
const EXCEL_PERCENT_FORMAT = "0.00%";

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF3A4D39" },
};

const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFFAF8F4" },
  size: 10,
};

const TOTAL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF2EDE4" },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFE5DDD0" } },
  left: { style: "thin", color: { argb: "FFE5DDD0" } },
  bottom: { style: "thin", color: { argb: "FFE5DDD0" } },
  right: { style: "thin", color: { argb: "FFE5DDD0" } },
};

function safeText(value: string | null | undefined): string {
  return neutralizeSpreadsheetFormula(value ?? "");
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = THIN_BORDER;
  });
}

function styleDataRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.border = THIN_BORDER;
    cell.alignment = {
      vertical: "middle",
      horizontal: typeof cell.value === "number" ? "right" : "left",
    };
  });
}

function styleTotalRow(row: ExcelJS.Row) {
  row.height = 22;
  row.eachCell((cell) => {
    cell.fill = TOTAL_FILL;
    cell.font = { bold: true, size: 10, color: { argb: "FF1F1D1A" } };
    cell.border = THIN_BORDER;
    cell.alignment = {
      vertical: "middle",
      horizontal: typeof cell.value === "number" ? "right" : "left",
    };
  });
}

function autoFitWorksheetColumns(
  worksheet: ExcelJS.Worksheet,
  minWidth = 12,
  maxWidth = 44
) {
  worksheet.columns.forEach((column) => {
    if (!column) return;
    let longest = minWidth;
    column.eachCell?.({ includeEmpty: true }, (cell) => {
      const value = cell.value;
      if (value === null || value === undefined) return;

      let textLength = 0;
      if (typeof value === "number") {
        // Tambahkan ruang format Rupiah ("Rp 100.000.000")
        textLength = String(Math.round(value)).length + 7;
      } else {
        textLength = String(value).length;
      }
      if (textLength + 3 > longest) {
        longest = textLength + 3;
      }
    });
    column.width = Math.min(maxWidth, Math.max(minWidth, longest));
  });
}

/**
 * Membangun workbook Excel (.xlsx) dengan 3 worksheet terformat rapi:
 * `Ringkasan`, `Pemesanan`, dan `Pembayaran`.
 */
export async function buildFinancialReportWorkbook(
  report: FinancialReportData,
  periodLabel: string
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = report.villaName;
  workbook.created = new Date(report.generatedAtIso);
  workbook.modified = new Date(report.generatedAtIso);

  const { summary, bookings, payments } = report;

  // =========================================================================
  // Worksheet 1: Ringkasan
  // =========================================================================
  const summarySheet = workbook.addWorksheet("Ringkasan");

  const titleRow = summarySheet.addRow([
    `${report.villaName} — Laporan Pemesanan & Pendapatan`,
  ]);
  titleRow.font = { bold: true, size: 14, color: { argb: "FF1F1D1A" } };
  titleRow.height = 26;
  summarySheet.mergeCells("A1:C1");

  summarySheet.addRow(["Periode Laporan", periodLabel, ""]);
  summarySheet.addRow([
    "Rentang Tanggal",
    `${summary.period_start} s.d. ${summary.period_end}`,
    "",
  ]);
  summarySheet.addRow([
    "Dicetak Pada",
    formatDateTimeWib(report.generatedAtIso, report.timeZone),
    "",
  ]);
  summarySheet.addRow([]);

  const summaryHeader = summarySheet.addRow([
    "Metrik Keuangan & Operasional",
    "Nilai",
    "Basis Akuntansi & Keterangan",
  ]);
  styleHeaderRow(summaryHeader);

  const kpiRows: Array<{
    label: string;
    value: number;
    numFmt: string;
    note: string;
    bold?: boolean;
  }> = [
    {
      label: "Pendapatan Kas Diterima (Bersih)",
      value: summary.verified_cash_received,
      numFmt: EXCEL_RUPIAH_FORMAT,
      note: "Basis kas: pembayaran terverifikasi dikurangi refund sesuai tanggal bayar",
      bold: true,
    },
    {
      label: "Kas Masuk Terverifikasi",
      value: summary.verified_inflow,
      numFmt: EXCEL_RUPIAH_FORMAT,
      note: "Akumulasi DP, pelunasan, dan biaya tambahan terverifikasi",
    },
    {
      label: "Pengembalian Dana (Refund Terverifikasi)",
      value: summary.verified_refund,
      numFmt: EXCEL_RUPIAH_FORMAT,
      note: "Total refund terverifikasi pada periode laporan",
    },
    {
      label: "Jumlah Pemesanan",
      value: summary.booking_count,
      numFmt: EXCEL_INTEGER_FORMAT,
      note: "Pesanan berstatus Dikonfirmasi & Selesai berdasarkan tanggal check-in",
    },
    {
      label: "Nilai Pemesanan Bruto",
      value: summary.gross_booking_value,
      numFmt: EXCEL_RUPIAH_FORMAT,
      note: "Total nilai tagihan pesanan Dikonfirmasi & Selesai pada periode ini",
      bold: true,
    },
    {
      label: "Malam Terisi",
      value: summary.occupied_nights,
      numFmt: EXCEL_INTEGER_FORMAT,
      note: `Dari total ${summary.total_period_nights} malam dalam periode`,
    },
    {
      label: "Total Malam Periode",
      value: summary.total_period_nights,
      numFmt: EXCEL_INTEGER_FORMAT,
      note: "Jumlah hari/malam inklusif pada rentang periode laporan",
    },
    {
      label: "Tingkat Okupansi",
      value: summary.occupancy_rate / 100,
      numFmt: EXCEL_PERCENT_FORMAT,
      note: "Irisan malam aktual terisi dibagi total malam periode",
      bold: true,
    },
    {
      label: "Sisa Piutang Aktif",
      value: summary.outstanding_balance,
      numFmt: EXCEL_RUPIAH_FORMAT,
      note: "Total sisa tagihan belum lunas pada pesanan Dikonfirmasi & Selesai periode ini",
      bold: true,
    },
  ];

  for (const item of kpiRows) {
    const row = summarySheet.addRow([item.label, item.value, item.note]);
    styleDataRow(row);
    const valueCell = row.getCell(2);
    valueCell.numFmt = item.numFmt;
    if (item.bold) {
      row.getCell(1).font = { bold: true };
      valueCell.font = { bold: true };
    }
  }

  autoFitWorksheetColumns(summarySheet, 18, 56);
  // Pastikan kolom nilai cukup lebar untuk angka Rupiah
  summarySheet.getColumn(2).width = Math.max(
    summarySheet.getColumn(2).width ?? 22,
    24
  );

  // =========================================================================
  // Worksheet 2: Pemesanan
  // =========================================================================
  const bookingsSheet = workbook.addWorksheet("Pemesanan", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const bookingsHeader = bookingsSheet.addRow([
    "Kode Booking",
    "Tipe Kamar",
    "Nama Tamu",
    "WhatsApp",
    "Check-in",
    "Check-out",
    "Malam",
    "Tamu",
    "Status",
    "Sumber",
    "Subtotal",
    "Diskon",
    "Biaya Tambahan",
    "Total Tagihan",
    "Terbayar Bersih",
    "Sisa Tagihan",
    "Status Bayar",
  ]);
  styleHeaderRow(bookingsHeader);

  let sumSubtotal = 0;
  let sumDiscount = 0;
  let sumExtra = 0;
  let sumTotal = 0;
  let sumNetPaid = 0;
  let sumRemaining = 0;

  for (const booking of bookings) {
    sumSubtotal += booking.subtotal_amount;
    sumDiscount += booking.discount_amount;
    sumExtra += booking.extra_charge_amount;
    sumTotal += booking.total_amount;
    sumNetPaid += booking.net_paid_amount;
    sumRemaining += booking.remaining_amount;

    const row = bookingsSheet.addRow([
      booking.booking_code,
      safeText(
        booking.room_name_snapshot
          ? booking.room_unit_label_snapshot
            ? `${booking.room_name_snapshot} — ${booking.room_unit_label_snapshot}`
            : booking.room_name_snapshot
          : "Umum"
      ),
      safeText(booking.guest_name),
      booking.guest_whatsapp,
      booking.check_in,
      booking.check_out,
      booking.nights_count,
      booking.guest_count,
      BOOKING_STATUS_META[booking.status].label,
      booking.source === "admin_manual" ? "Booking Manual" : "Website",
      booking.subtotal_amount,
      booking.discount_amount,
      booking.extra_charge_amount,
      booking.total_amount,
      booking.net_paid_amount,
      booking.remaining_amount,
      booking.payment_badge,
    ]);
    styleDataRow(row);
    row.getCell(7).numFmt = EXCEL_INTEGER_FORMAT;
    row.getCell(8).numFmt = EXCEL_INTEGER_FORMAT;
    for (const colIdx of [11, 12, 13, 14, 15, 16]) {
      row.getCell(colIdx).numFmt = EXCEL_RUPIAH_FORMAT;
    }
  }

  if (bookings.length > 0) {
    const totalRow = bookingsSheet.addRow([
      "TOTAL",
      "",
      `${bookings.length} pemesanan`,
      "",
      "",
      "",
      bookings.reduce((acc, item) => acc + item.nights_count, 0),
      "",
      "",
      "",
      sumSubtotal,
      sumDiscount,
      sumExtra,
      sumTotal,
      sumNetPaid,
      sumRemaining,
      "",
    ]);
    styleTotalRow(totalRow);
    totalRow.getCell(7).numFmt = EXCEL_INTEGER_FORMAT;
    for (const colIdx of [11, 12, 13, 14, 15, 16]) {
      totalRow.getCell(colIdx).numFmt = EXCEL_RUPIAH_FORMAT;
    }
  }

  autoFitWorksheetColumns(bookingsSheet, 12, 34);

  // =========================================================================
  // Worksheet 3: Pembayaran
  // =========================================================================
  const paymentsSheet = workbook.addWorksheet("Pembayaran", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const paymentsHeader = paymentsSheet.addRow([
    "Tanggal Bayar",
    "Kode Booking",
    "Nama Tamu",
    "Status Pesanan",
    "Jenis Pembayaran",
    "Metode",
    "Nominal",
    "Arus Kas Bersih",
    "Catatan Pengelola",
  ]);
  styleHeaderRow(paymentsHeader);

  let sumSignedCash = 0;

  for (const payment of payments) {
    sumSignedCash += payment.signed_amount;

    const row = paymentsSheet.addRow([
      payment.payment_date,
      payment.booking_code,
      safeText(payment.guest_name),
      BOOKING_STATUS_META[payment.booking_status].label,
      PAYMENT_TYPE_LABEL[payment.payment_type],
      safeText(payment.payment_method),
      payment.amount,
      payment.signed_amount,
      safeText(payment.admin_notes),
    ]);
    styleDataRow(row);
    row.getCell(7).numFmt = EXCEL_RUPIAH_FORMAT;
    row.getCell(8).numFmt = EXCEL_RUPIAH_FORMAT;
  }

  if (payments.length > 0) {
    const totalRow = paymentsSheet.addRow([
      "TOTAL KAS BERSIH",
      `${payments.length} transaksi`,
      "",
      "",
      "",
      "",
      "",
      sumSignedCash,
      "",
    ]);
    styleTotalRow(totalRow);
    totalRow.getCell(8).numFmt = EXCEL_RUPIAH_FORMAT;
  }

  autoFitWorksheetColumns(paymentsSheet, 14, 42);

  return workbook;
}

export async function buildFinancialReportWorkbookBuffer(
  report: FinancialReportData,
  periodLabel: string
): Promise<Buffer> {
  const workbook = await buildFinancialReportWorkbook(report, periodLabel);
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
