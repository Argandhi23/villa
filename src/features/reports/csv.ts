import {
  BOOKING_STATUS_META,
  PAYMENT_TYPE_LABEL,
} from "@/components/shared/status-badge";
import type { FinancialReportData } from "@/features/reports/types";
import { formatDateTimeWib } from "@/lib/format";

const FORMULA_INJECTION_PATTERN = /^[\t\r\n]*[=+\-@]/;

/**
 * Menetralkan potensi CSV / Spreadsheet Formula Injection (DDE / Excel formula)
 * pada nilai string yang berasal dari input pengguna dengan menambahkan prefiks apostrof.
 */
export function neutralizeSpreadsheetFormula(raw: string): string {
  if (raw.length === 0) {
    return raw;
  }
  if (
    FORMULA_INJECTION_PATTERN.test(raw) ||
    raw.startsWith("\t") ||
    raw.startsWith("\r")
  ) {
    return `'${raw}`;
  }
  return raw;
}

/**
 * Mengamankan satu sel CSV (RFC 4180) dengan formula-injection neutralization
 * untuk teks, sembari menjaga angka (termasuk refund negatif) tetap numerik bersih.
 */
export function escapeCsvCell(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "0";
  }

  const safeText = neutralizeSpreadsheetFormula(value);
  if (/[",\r\n]/.test(safeText)) {
    return `"${safeText.replace(/"/g, '""')}"`;
  }
  return safeText;
}

function serializeRow(cells: readonly (string | number | null | undefined)[]): string {
  return cells.map(escapeCsvCell).join(",");
}

/**
 * Membangun konten CSV laporan keuangan ber-UTF-8 BOM (`\uFEFF`) dan akhiran CRLF
 * agar teks Bahasa Indonesia serta nominal angka terbaca rapi di Microsoft Excel Windows.
 */
export function buildFinancialReportCsv(
  report: FinancialReportData,
  periodLabel: string
): string {
  const { summary, bookings, payments } = report;
  const rows: string[] = [];

  // Bagian 1: Ringkasan KPI
  rows.push(
    serializeRow([`${report.villaName} — Laporan Pemesanan & Pendapatan`])
  );
  rows.push(serializeRow(["Periode", periodLabel]));
  rows.push(
    serializeRow([
      "Rentang Tanggal",
      `${summary.period_start} s.d. ${summary.period_end}`,
    ])
  );
  rows.push(
    serializeRow([
      "Dicetak Pada",
      formatDateTimeWib(report.generatedAtIso, report.timeZone),
    ])
  );
  rows.push("");

  rows.push(serializeRow(["RINGKASAN KPI PERIODE"]));
  rows.push(serializeRow(["Metrik", "Nilai", "Keterangan"]));
  rows.push(
    serializeRow([
      "Pendapatan Kas Diterima (Rp)",
      summary.verified_cash_received,
      "Basis kas: total pembayaran terverifikasi dikurangi refund sesuai tanggal bayar",
    ])
  );
  rows.push(
    serializeRow([
      "Kas Masuk Terverifikasi (Rp)",
      summary.verified_inflow,
      "DP, pelunasan, dan biaya tambahan terverifikasi",
    ])
  );
  rows.push(
    serializeRow([
      "Refund Terverifikasi (Rp)",
      summary.verified_refund,
      "Pengembalian dana terverifikasi pada periode ini",
    ])
  );
  rows.push(
    serializeRow([
      "Jumlah Pemesanan",
      summary.booking_count,
      "Status Dikonfirmasi & Selesai berdasarkan tanggal check-in",
    ])
  );
  rows.push(
    serializeRow([
      "Nilai Pemesanan Bruto (Rp)",
      summary.gross_booking_value,
      "Total tagihan pemesanan Dikonfirmasi & Selesai pada periode ini",
    ])
  );
  rows.push(
    serializeRow([
      "Malam Terisi",
      summary.occupied_nights,
      `Dari total ${summary.total_period_nights} malam dalam periode`,
    ])
  );
  rows.push(
    serializeRow([
      "Tingkat Okupansi (%)",
      summary.occupancy_rate,
      "Irisan malam aktual terisi dibagi total malam periode",
    ])
  );
  rows.push(
    serializeRow([
      "Sisa Piutang Aktif (Rp)",
      summary.outstanding_balance,
      "Sisa tagihan belum lunas dari pemesanan Dikonfirmasi & Selesai periode ini",
    ])
  );
  rows.push("");

  // Bagian 2: Rincian Pemesanan
  rows.push(serializeRow(["PEMESANAN PERIODE TERKAIT"]));
  rows.push(
    serializeRow([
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
      "Subtotal (Rp)",
      "Diskon (Rp)",
      "Biaya Tambahan (Rp)",
      "Total Tagihan (Rp)",
      "Terbayar Bersih (Rp)",
      "Sisa Tagihan (Rp)",
      "Status Pembayaran",
    ])
  );

  for (const booking of bookings) {
    rows.push(
      serializeRow([
        booking.booking_code,
        booking.room_name_snapshot
          ? booking.room_unit_label_snapshot
            ? `${booking.room_name_snapshot} — ${booking.room_unit_label_snapshot}`
            : booking.room_name_snapshot
          : "Umum",
        booking.guest_name,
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
      ])
    );
  }
  rows.push("");

  // Bagian 3: Rincian Transaksi Pembayaran Terverifikasi
  rows.push(serializeRow(["TRANSAKSI PEMBAYARAN TERVERIFIKASI"]));
  rows.push(
    serializeRow([
      "Tanggal Bayar",
      "Kode Booking",
      "Nama Tamu",
      "Status Pesanan",
      "Jenis Pembayaran",
      "Metode",
      "Nominal (Rp)",
      "Arus Kas Bersih (Rp)",
      "Catatan Pengelola",
    ])
  );

  for (const payment of payments) {
    rows.push(
      serializeRow([
        payment.payment_date,
        payment.booking_code,
        payment.guest_name,
        BOOKING_STATUS_META[payment.booking_status].label,
        PAYMENT_TYPE_LABEL[payment.payment_type],
        payment.payment_method,
        payment.amount,
        payment.signed_amount,
        payment.admin_notes ?? "",
      ])
    );
  }

  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
