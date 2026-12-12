import Link from "next/link";
import {
  BedDoubleIcon,
  CalendarCheck2Icon,
  ReceiptTextIcon,
  WalletIcon,
} from "lucide-react";
import {
  BookingStatusBadge,
  PAYMENT_TYPE_LABEL,
  PaymentSummaryBadgeTag,
} from "@/components/shared/status-badge";
import { VillaLogoMark } from "@/components/shared/villa-logo";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  FinancialReportData,
  ResolvedReportPeriod,
} from "@/features/reports/types";
import {
  formatDateId,
  formatDateRangeId,
  formatDateTimeWib,
  formatNumberId,
  formatPercentageId,
  formatRupiah,
} from "@/lib/format";

interface PrintableReportViewProps {
  report: FinancialReportData;
  period: ResolvedReportPeriod;
}

export function PrintableReportView({
  report,
  period,
}: PrintableReportViewProps) {
  const { summary, bookings, payments } = report;

  const totalBookingNights = bookings.reduce(
    (acc, item) => acc + item.nights_count,
    0
  );
  const totalBookingAmount = bookings.reduce(
    (acc, item) => acc + item.total_amount,
    0
  );
  const totalBookingPaid = bookings.reduce(
    (acc, item) => acc + item.net_paid_amount,
    0
  );
  const totalBookingRemaining = bookings.reduce(
    (acc, item) => acc + item.remaining_amount,
    0
  );

  const periodRangeDisplay =
    summary.period_start === summary.period_end
      ? formatDateId(summary.period_start, { shortMonth: true })
      : formatDateRangeId(summary.period_start, summary.period_end, {
          shortMonth: true,
        });

  const printedAtLabel = formatDateTimeWib(
    report.generatedAtIso,
    report.timeZone
  );

  return (
    <div
      data-testid="printable-report-view"
      className="flex flex-col gap-6 print:gap-4"
    >
      {/* Kop Laporan Resmi Khusus Cetak A4 */}
      <header
        data-testid="report-print-header"
        className="hidden border-b border-border pb-3 print:flex print:flex-col print:gap-1"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <VillaLogoMark variant="plain" className="mt-0.5 size-6 shrink-0 text-foreground" />
            <div className="flex flex-col gap-0.5">
              <p className="text-lg font-semibold tracking-tight text-foreground">
                {report.villaName} — Laporan Pemesanan &amp; Pendapatan
              </p>
              {report.villaAddress ? (
                <p className="text-xs text-muted-foreground">
                  {report.villaAddress}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-col items-end gap-0.5 text-right text-xs tabular-nums">
            <span className="font-semibold text-foreground">
              Periode: {period.periodLabel}
            </span>
            <span className="text-muted-foreground">{periodRangeDisplay}</span>
            <span className="text-muted-foreground">
              Dicetak: {printedAtLabel}
            </span>
          </div>
        </div>
      </header>

      {/* 4 KPI Resmi (RPC get_financial_report) */}
      <section
        aria-label="Ringkasan 4 KPI Keuangan dan Okupansi"
        data-testid="report-kpi-grid"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-2 print:gap-3"
      >
        {/* KPI 1: Pendapatan Kas Diterima */}
        <Card className="print-avoid-break" data-testid="report-kpi-cash">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Pendapatan Kas Diterima
            </CardDescription>
            <WalletIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-primary print:hidden"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums print:text-lg">
              {formatRupiah(summary.verified_cash_received)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Masuk{" "}
              <span className="font-medium text-foreground">
                {formatRupiah(summary.verified_inflow)}
              </span>{" "}
              &bull; Refund{" "}
              <span className="font-medium text-status-danger-foreground">
                {formatRupiah(summary.verified_refund)}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              Basis kas (tanggal bayar terverifikasi)
            </p>
          </CardContent>
        </Card>

        {/* KPI 2: Jumlah & Nilai Pemesanan */}
        <Card className="print-avoid-break" data-testid="report-kpi-bookings">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Jumlah &amp; Nilai Pemesanan
            </CardDescription>
            <CalendarCheck2Icon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-primary print:hidden"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums print:text-lg">
              {formatRupiah(summary.gross_booking_value)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              <span className="font-medium text-foreground">
                {formatNumberId(summary.booking_count)}
              </span>{" "}
              pemesanan (Dikonfirmasi &amp; Selesai)
            </p>
            <p className="text-xs text-muted-foreground">
              Berdasarkan tanggal check-in periode ini
            </p>
          </CardContent>
        </Card>

        {/* KPI 3: Tingkat Okupansi */}
        <Card className="print-avoid-break" data-testid="report-kpi-occupancy">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Tingkat Okupansi
            </CardDescription>
            <BedDoubleIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-primary print:hidden"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums print:text-lg">
              {formatPercentageId(summary.occupancy_rate, 2)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              <span className="font-medium text-foreground">
                {formatNumberId(summary.occupied_nights)}
              </span>{" "}
              dari{" "}
              <span className="font-medium text-foreground">
                {formatNumberId(summary.total_period_nights)}
              </span>{" "}
              malam periode
            </p>
            <p className="text-xs text-muted-foreground">
              Irisan malam aktual terisi (Dikonfirmasi &amp; Selesai)
            </p>
          </CardContent>
        </Card>

        {/* KPI 4: Sisa Piutang Aktif */}
        <Card
          className="print-avoid-break"
          data-testid="report-kpi-outstanding"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Sisa Piutang Aktif
            </CardDescription>
            <ReceiptTextIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-accent-terracotta print:hidden"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums print:text-lg">
              {formatRupiah(summary.outstanding_balance)}
            </p>
            <p className="text-xs text-muted-foreground">
              Sisa tagihan belum lunas pada pesanan periode ini
            </p>
            <p className="text-xs text-muted-foreground">
              Total tagihan dikurangi kas terverifikasi
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Tabel 1: Pemesanan Periode Terkait */}
      <Card
        className="gap-0 py-0"
        data-testid="report-bookings-section"
      >
        <CardHeader className="border-b border-border py-4">
          <CardTitle className="text-base">
            Pemesanan Periode Terkait ({period.periodLabel})
          </CardTitle>
          <CardDescription>
            Daftar pemesanan berstatus Dikonfirmasi dan Selesai dengan tanggal
            check-in pada rentang {periodRangeDisplay}.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary" className="tabular-nums">
              {formatNumberId(bookings.length)} pemesanan
            </Badge>
          </CardAction>
        </CardHeader>

        {bookings.length === 0 ? (
          <CardContent className="py-8 text-center">
            <p className="text-sm font-medium text-foreground">
              Belum ada pemesanan terkonfirmasi pada periode ini
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pemesanan yang berstatus Dikonfirmasi atau Selesai dengan tanggal
              check-in di periode ini akan tampil di sini.
            </p>
          </CardContent>
        ) : (
          <>
            {/* Desktop & Print Table */}
            <div className="hidden md:block print:block">
              <Table data-testid="report-bookings-table">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Kode Booking
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Tamu
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Jadwal Menginap
                    </TableHead>
                    <TableHead className="text-right print:px-2 print:py-1.5 print:text-[10px]">
                      Malam
                    </TableHead>
                    <TableHead className="text-right print:px-2 print:py-1.5 print:text-[10px]">
                      Total Tagihan
                    </TableHead>
                    <TableHead className="text-right print:px-2 print:py-1.5 print:text-[10px]">
                      Terbayar Bersih
                    </TableHead>
                    <TableHead className="text-right print:px-2 print:py-1.5 print:text-[10px]">
                      Sisa Tagihan
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bookings.map((booking) => (
                    <TableRow
                      key={booking.id}
                      className="print-avoid-break"
                      data-testid="report-booking-row"
                    >
                      <TableCell className="tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        <Link
                          href={`/admin/pemesanan/${booking.id}`}
                          className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline print:no-underline"
                        >
                          {booking.booking_code}
                        </Link>
                      </TableCell>
                      <TableCell className="print:whitespace-normal print:px-2 print:py-1.5 print:text-xs">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">
                            {booking.guest_name}
                          </span>
                          {booking.room_name_snapshot ? (
                            <span className="text-[0.6875rem] text-muted-foreground">
                              {booking.room_name_snapshot}
                              {booking.room_unit_label_snapshot
                                ? ` • ${booking.room_unit_label_snapshot}`
                                : ""}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums print:whitespace-normal print:px-2 print:py-1.5 print:text-xs">
                        {formatDateRangeId(booking.check_in, booking.check_out)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        {formatNumberId(booking.nights_count)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        {formatRupiah(booking.total_amount)}
                      </TableCell>
                      <TableCell className="text-right text-status-confirmed-foreground tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        {formatRupiah(booking.net_paid_amount)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        {formatRupiah(booking.remaining_amount)}
                      </TableCell>
                      <TableCell className="print:px-2 print:py-1.5 print:text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <BookingStatusBadge status={booking.status} />
                          <PaymentSummaryBadgeTag
                            badge={booking.payment_badge}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="print-avoid-break hover:bg-transparent">
                    <TableCell
                      colSpan={3}
                      className="font-semibold text-foreground print:px-2 print:py-1.5 print:text-xs"
                    >
                      Total Pemesanan Periode ({formatNumberId(bookings.length)}
                      )
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums print:px-2 print:py-1.5 print:text-xs">
                      {formatNumberId(totalBookingNights)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums print:px-2 print:py-1.5 print:text-xs">
                      {formatRupiah(totalBookingAmount)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-status-confirmed-foreground tabular-nums print:px-2 print:py-1.5 print:text-xs">
                      {formatRupiah(totalBookingPaid)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums print:px-2 print:py-1.5 print:text-xs">
                      {formatRupiah(totalBookingRemaining)}
                    </TableCell>
                    <TableCell className="print:px-2 print:py-1.5" />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul className="flex flex-col divide-y divide-border md:hidden print:hidden">
              {bookings.map((booking) => (
                <li key={booking.id} className="flex flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        href={`/admin/pemesanan/${booking.id}`}
                        className="text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline tabular-nums"
                      >
                        {booking.booking_code}
                      </Link>
                      <span className="truncate text-sm font-medium text-foreground">
                        {booking.guest_name}
                      </span>
                    </div>
                    <BookingStatusBadge status={booking.status} />
                  </div>

                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatDateRangeId(booking.check_in, booking.check_out)} (
                    {booking.nights_count} malam)
                  </p>

                  <div className="grid grid-cols-3 gap-2 border-t border-border pt-2 text-xs tabular-nums">
                    <div className="flex flex-col">
                      <span className="text-muted-foreground">Total</span>
                      <span className="font-semibold text-foreground">
                        {formatRupiah(booking.total_amount)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-muted-foreground">Terbayar</span>
                      <span className="font-semibold text-status-confirmed-foreground">
                        {formatRupiah(booking.net_paid_amount)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-muted-foreground">Sisa</span>
                      <span className="font-semibold text-foreground">
                        {formatRupiah(booking.remaining_amount)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      {/* Tabel 2: Transaksi Pembayaran Periode Terkait */}
      <Card
        className="gap-0 py-0"
        data-testid="report-payments-section"
      >
        <CardHeader className="border-b border-border py-4">
          <CardTitle className="text-base">
            Transaksi Pembayaran Terverifikasi ({period.periodLabel})
          </CardTitle>
          <CardDescription>
            Seluruh arus kas terverifikasi (kas masuk dan refund) berdasarkan
            tanggal pembayaran pada rentang {periodRangeDisplay}.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary" className="tabular-nums">
              {formatNumberId(payments.length)} transaksi
            </Badge>
          </CardAction>
        </CardHeader>

        {payments.length === 0 ? (
          <CardContent className="py-8 text-center">
            <p className="text-sm font-medium text-foreground">
              Belum ada transaksi pembayaran terverifikasi pada periode ini
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Transaksi berstatus Terverifikasi dengan tanggal bayar pada
              periode ini akan tercatat di buku kas laporan.
            </p>
          </CardContent>
        ) : (
          <>
            {/* Desktop & Print Table */}
            <div className="hidden md:block print:block">
              <Table data-testid="report-payments-table">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Tanggal Bayar
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Kode Booking
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Tamu
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Jenis
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Metode
                    </TableHead>
                    <TableHead className="text-right print:px-2 print:py-1.5 print:text-[10px]">
                      Arus Kas
                    </TableHead>
                    <TableHead className="print:px-2 print:py-1.5 print:text-[10px]">
                      Catatan
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow
                      key={payment.id}
                      className="print-avoid-break"
                      data-testid="report-payment-row"
                    >
                      <TableCell className="tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        {formatDateId(payment.payment_date, {
                          shortMonth: true,
                        })}
                      </TableCell>
                      <TableCell className="tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        <Link
                          href={`/admin/pemesanan/${payment.booking_id}#pembayaran`}
                          className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline print:no-underline"
                        >
                          {payment.booking_code}
                        </Link>
                      </TableCell>
                      <TableCell className="print:whitespace-normal print:px-2 print:py-1.5 print:text-xs">
                        <span className="font-medium text-foreground">
                          {payment.guest_name}
                        </span>
                      </TableCell>
                      <TableCell className="print:px-2 print:py-1.5 print:text-xs">
                        {PAYMENT_TYPE_LABEL[payment.payment_type]}
                      </TableCell>
                      <TableCell className="print:px-2 print:py-1.5 print:text-xs">
                        {payment.payment_method}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums print:px-2 print:py-1.5 print:text-xs">
                        <span
                          className={
                            payment.payment_type === "refund"
                              ? "text-status-danger-foreground"
                              : "text-foreground"
                          }
                        >
                          {payment.payment_type === "refund" ? "-" : "+"}
                          {formatRupiah(payment.amount)}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate text-xs text-muted-foreground print:max-w-none print:whitespace-normal print:px-2 print:py-1.5">
                        {payment.admin_notes || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="print-avoid-break hover:bg-transparent">
                    <TableCell
                      colSpan={5}
                      className="font-semibold text-foreground print:px-2 print:py-1.5 print:text-xs"
                    >
                      Total Pendapatan Kas Diterima (Masuk{" "}
                      <span className="tabular-nums">
                        {formatRupiah(summary.verified_inflow)}
                      </span>{" "}
                      &minus; Refund{" "}
                      <span className="tabular-nums">
                        {formatRupiah(summary.verified_refund)}
                      </span>
                      )
                    </TableCell>
                    <TableCell className="text-right font-semibold text-foreground tabular-nums print:px-2 print:py-1.5 print:text-xs">
                      {formatRupiah(summary.verified_cash_received)}
                    </TableCell>
                    <TableCell className="print:px-2 print:py-1.5" />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul className="flex flex-col divide-y divide-border md:hidden print:hidden">
              {payments.map((payment) => (
                <li key={payment.id} className="flex flex-col gap-1.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        href={`/admin/pemesanan/${payment.booking_id}#pembayaran`}
                        className="text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline tabular-nums"
                      >
                        {payment.booking_code}
                      </Link>
                      <span className="truncate text-sm font-medium text-foreground">
                        {payment.guest_name}
                      </span>
                    </div>
                    <span
                      className={
                        payment.payment_type === "refund"
                          ? "text-sm font-semibold text-status-danger-foreground tabular-nums"
                          : "text-sm font-semibold text-foreground tabular-nums"
                      }
                    >
                      {payment.payment_type === "refund" ? "-" : "+"}
                      {formatRupiah(payment.amount)}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatDateId(payment.payment_date, { shortMonth: true })}{" "}
                    &bull; {PAYMENT_TYPE_LABEL[payment.payment_type]} &bull;{" "}
                    {payment.payment_method}
                  </p>

                  {payment.admin_notes ? (
                    <p className="text-xs text-muted-foreground">
                      Catatan: {payment.admin_notes}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      {/* Footer Khusus Cetak A4 */}
      <footer className="hidden border-t border-border pt-2 text-[10px] text-muted-foreground print:flex print:items-center print:justify-between">
        <span>{report.villaName} &bull; Laporan Operasional &amp; Keuangan</span>
        <span className="tabular-nums">Dicetak pada {printedAtLabel}</span>
      </footer>
    </div>
  );
}
