import type { Metadata } from "next";
import { InfoIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PrintableReportView } from "@/features/reports/components/printable-report-view";
import { ReportPeriodControls } from "@/features/reports/components/report-period-controls";
import {
  getFinancialReportData,
  getReportTodayAndTimezone,
} from "@/features/reports/queries";
import { resolveReportPeriod } from "@/features/reports/schemas";
import { requireAdmin } from "@/lib/auth";
import { formatDateId, formatDateRangeId } from "@/lib/format";

export const metadata: Metadata = {
  title: "Laporan Pemesanan & Pendapatan",
};

export const dynamic = "force-dynamic";

interface AdminReportsPageProps {
  searchParams: Promise<{
    mode?: string | string[];
    date?: string | string[];
    month?: string | string[];
    year?: string | string[];
    from?: string | string[];
    to?: string | string[];
  }>;
}

export default async function AdminReportsPage({
  searchParams,
}: AdminReportsPageProps) {
  const { supabase } = await requireAdmin();
  const [rawParams, todayInfo] = await Promise.all([
    searchParams,
    getReportTodayAndTimezone(supabase),
  ]);

  const period = resolveReportPeriod(rawParams, todayInfo.todayIso);
  const report = await getFinancialReportData(supabase, {
    from: period.from,
    to: period.to,
  });

  const currentYear = Number.parseInt(todayInfo.todayIso.slice(0, 4), 10);
  const periodRangeDisplay =
    period.from === period.to
      ? formatDateId(period.from, { shortMonth: true })
      : formatDateRangeId(period.from, period.to, { shortMonth: true });

  const controlsKey = `${period.mode}:${period.from}:${period.to}`;

  return (
    <div className="flex flex-col gap-6 print:gap-4">
      {/* Header Layar (Disembunyikan saat Cetak A4 karena memakai Kop Resmi) */}
      <div
        data-print-hidden="true"
        className="print-hidden print:hidden flex flex-col gap-1"
      >
        <p className="type-micro">Analitik &amp; Pelaporan</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Laporan Pemesanan &amp; Pendapatan
        </h1>
        <p className="text-sm text-muted-foreground tabular-nums">
          Periode aktif:{" "}
          <span className="font-medium text-foreground">
            {period.periodLabel}
          </span>{" "}
          ({periodRangeDisplay})
        </p>
      </div>

      {/* Filter Periode & Tombol Cetak / Ekspor */}
      <ReportPeriodControls
        key={controlsKey}
        period={period}
        currentYear={currentYear}
      />

      {period.rangeNotice ? (
        <Alert
          data-print-hidden="true"
          className="print-hidden print:hidden"
        >
          <InfoIcon strokeWidth={1.5} />
          <AlertTitle>Penyesuaian Rentang Laporan</AlertTitle>
          <AlertDescription>{period.rangeNotice}</AlertDescription>
        </Alert>
      ) : null}

      {/* Konten Laporan + Layout Cetak A4 */}
      <PrintableReportView report={report} period={period} />
    </div>
  );
}
