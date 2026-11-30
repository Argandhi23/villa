"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import {
  DownloadIcon,
  FileSpreadsheetIcon,
  PrinterIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  REPORT_MONTH_OPTIONS,
  REPORT_PERIOD_MODE_LABEL,
  REPORT_PERIOD_MODES,
  buildAdminReportHref,
  buildReportExportHref,
} from "@/features/reports/schemas";
import type {
  ReportPeriodMode,
  ResolvedReportPeriod,
} from "@/features/reports/types";

interface ReportPeriodControlsProps {
  period: ResolvedReportPeriod;
  currentYear: number;
}

export function ReportPeriodControls({
  period,
  currentYear,
}: ReportPeriodControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<ReportPeriodMode>(period.mode);
  const [date, setDate] = useState(period.date);
  const [month, setMonth] = useState(period.month);
  const [year, setYear] = useState(period.year);
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);

  const yearOptions = Array.from(
    new Set([
      ...Array.from({ length: 7 }, (_, index) => currentYear - 4 + index),
      period.year,
    ])
  ).sort((a, b) => b - a);

  function handleSelectMode(nextMode: ReportPeriodMode) {
    setMode(nextMode);
    if (nextMode !== "custom") {
      startTransition(() => {
        router.push(
          buildAdminReportHref({
            mode: nextMode,
            date,
            month,
            year,
          })
        );
      });
    }
  }

  function handleApply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(() => {
      router.push(
        buildAdminReportHref({
          mode,
          date,
          month,
          year,
          from,
          to,
        })
      );
    });
  }

  const selectedMonthLabel =
    REPORT_MONTH_OPTIONS.find((item) => item.value === month)?.label ??
    String(month);

  const xlsxHref = buildReportExportHref({
    from: period.from,
    to: period.to,
    format: "xlsx",
  });

  const csvHref = buildReportExportHref({
    from: period.from,
    to: period.to,
    format: "csv",
  });

  return (
    <div
      data-print-hidden="true"
      data-testid="report-period-controls"
      className="print-hidden print:hidden flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
    >
      {/* Mode Periode + Tombol Cetak/Ekspor */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div
          role="group"
          aria-label="Pilih mode periode laporan"
          className="flex flex-wrap items-center gap-1.5"
        >
          {REPORT_PERIOD_MODES.map((modeOption) => {
            const isActive = mode === modeOption;
            return (
              <button
                key={modeOption}
                type="button"
                onClick={() => handleSelectMode(modeOption)}
                aria-pressed={isActive}
                data-testid={`report-mode-${modeOption}`}
                className={cn(
                  "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {REPORT_PERIOD_MODE_LABEL[modeOption]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            data-testid="report-print-button"
          >
            <PrinterIcon data-icon="inline-start" strokeWidth={1.5} />
            Cetak / Simpan PDF
          </Button>

          <Button
            variant="default"
            size="sm"
            render={<a href={xlsxHref} download />}
            nativeButton={false}
            data-testid="report-export-xlsx-button"
          >
            <FileSpreadsheetIcon data-icon="inline-start" strokeWidth={1.5} />
            Ekspor Excel (.xlsx)
          </Button>

          <Button
            variant="outline"
            size="sm"
            render={<a href={csvHref} download />}
            nativeButton={false}
            data-testid="report-export-csv-button"
          >
            <DownloadIcon data-icon="inline-start" strokeWidth={1.5} />
            Ekspor CSV
          </Button>
        </div>
      </div>

      {/* Form Input Periode Sesuai Mode */}
      <form
        onSubmit={handleApply}
        className="flex flex-wrap items-end gap-3 border-t border-border pt-3"
      >
        {mode === "daily" ? (
          <Field className="w-full gap-1 sm:w-52">
            <FieldLabel
              htmlFor="report-daily-date"
              className="text-xs font-medium text-muted-foreground"
            >
              Tanggal Laporan
            </FieldLabel>
            <Input
              id="report-daily-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="tabular-nums"
              data-testid="report-daily-date-input"
            />
          </Field>
        ) : null}

        {mode === "monthly" ? (
          <>
            <Field className="w-full gap-1 sm:w-44">
              <FieldLabel
                htmlFor="report-month-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Bulan
              </FieldLabel>
              <Select
                value={String(month)}
                onValueChange={(value) => {
                  if (value) setMonth(Number(value));
                }}
              >
                <SelectTrigger id="report-month-select" className="w-full">
                  <SelectValue>{selectedMonthLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {REPORT_MONTH_OPTIONS.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={String(option.value)}
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field className="w-full gap-1 sm:w-32">
              <FieldLabel
                htmlFor="report-month-year-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Tahun
              </FieldLabel>
              <Select
                value={String(year)}
                onValueChange={(value) => {
                  if (value) setYear(Number(value));
                }}
              >
                <SelectTrigger
                  id="report-month-year-select"
                  className="w-full tabular-nums"
                >
                  <SelectValue>{String(year)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {yearOptions.map((yearOption) => (
                      <SelectItem
                        key={yearOption}
                        value={String(yearOption)}
                        className="tabular-nums"
                      >
                        {yearOption}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </>
        ) : null}

        {mode === "yearly" ? (
          <Field className="w-full gap-1 sm:w-36">
            <FieldLabel
              htmlFor="report-year-select"
              className="text-xs font-medium text-muted-foreground"
            >
              Tahun Laporan
            </FieldLabel>
            <Select
              value={String(year)}
              onValueChange={(value) => {
                if (value) setYear(Number(value));
              }}
            >
              <SelectTrigger
                id="report-year-select"
                className="w-full tabular-nums"
              >
                <SelectValue>{String(year)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {yearOptions.map((yearOption) => (
                    <SelectItem
                      key={yearOption}
                      value={String(yearOption)}
                      className="tabular-nums"
                    >
                      {yearOption}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        ) : null}

        {mode === "custom" ? (
          <>
            <Field className="w-full gap-1 sm:w-44">
              <FieldLabel
                htmlFor="report-custom-from"
                className="text-xs font-medium text-muted-foreground"
              >
                Dari Tanggal
              </FieldLabel>
              <Input
                id="report-custom-from"
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className="tabular-nums"
                data-testid="report-custom-from-input"
              />
            </Field>

            <Field className="w-full gap-1 sm:w-44">
              <FieldLabel
                htmlFor="report-custom-to"
                className="text-xs font-medium text-muted-foreground"
              >
                Sampai Tanggal
              </FieldLabel>
              <Input
                id="report-custom-to"
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="tabular-nums"
                data-testid="report-custom-to-input"
              />
            </Field>
          </>
        ) : null}

        <Button
          type="submit"
          variant="secondary"
          disabled={isPending}
          className="w-full sm:w-auto"
          data-testid="report-apply-period-button"
        >
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          {isPending ? "Memuat..." : "Terapkan Periode"}
        </Button>
      </form>
    </div>
  );
}
