"use client";

import { useMemo, useState } from "react";
import { cn } from "cn";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCcwIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatDateId, formatRupiah } from "@/lib/format";
import {
  INDONESIAN_WEEKDAY_SHORT,
  addMonths,
  buildMonthGrid,
  compareYearMonth,
  diffDaysIso,
  evaluateCalendarDay,
  findNextUnavailableAfter,
  formatMonthYearId,
  formatWeekendNightsLabel,
  getYearMonthFromIso,
  selectCalendarDate,
  type YearMonth,
} from "@/features/availability/calendar-utils";
import type {
  PublicSpecialRate,
  UnavailableDateEntry,
} from "@/features/availability/types";

interface AvailabilityCalendarProps {
  todayIso: string;
  rangeTo: string;
  maxNightsOnline: number;
  weekdayPrice: number;
  weekendPrice: number;
  weekendNights: readonly number[];
  checkInTime: string;
  checkOutTime: string;
  unavailableDates: readonly UnavailableDateEntry[];
  specialRates: readonly PublicSpecialRate[];
  checkIn: string | null;
  checkOut: string | null;
  onChangeRange: (next: {
    checkIn: string | null;
    checkOut: string | null;
  }) => void;
  isRefreshing?: boolean;
  dateError?: string;
}

export function AvailabilityCalendar({
  todayIso,
  rangeTo,
  maxNightsOnline,
  weekdayPrice,
  weekendPrice,
  weekendNights,
  checkInTime,
  checkOutTime,
  unavailableDates,
  specialRates,
  checkIn,
  checkOut,
  onChangeRange,
  isRefreshing = false,
  dateError,
}: AvailabilityCalendarProps) {
  const minMonth = useMemo(() => getYearMonthFromIso(todayIso), [todayIso]);
  const maxMonth = useMemo(() => getYearMonthFromIso(rangeTo), [rangeTo]);

  const [baseMonth, setBaseMonth] = useState<YearMonth>(() => {
    if (checkIn) {
      const prefillMonth = getYearMonthFromIso(checkIn);
      if (
        compareYearMonth(prefillMonth, minMonth) >= 0 &&
        compareYearMonth(prefillMonth, maxMonth) <= 0
      ) {
        return prefillMonth;
      }
    }
    return minMonth;
  });

  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const unavailableMap = useMemo(() => {
    const map = new Map<string, UnavailableDateEntry["reason"]>();
    for (const item of unavailableDates) {
      map.set(item.date, item.reason);
    }
    return map;
  }, [unavailableDates]);

  const unavailableSet = useMemo(
    () => new Set(unavailableMap.keys()),
    [unavailableMap]
  );

  const specialRateMap = useMemo(() => {
    const map = new Map<string, PublicSpecialRate>();
    for (const rate of specialRates) {
      map.set(rate.rate_date, rate);
    }
    return map;
  }, [specialRates]);

  const nextUnavailableAfterCheckIn = useMemo(() => {
    if (!checkIn || checkOut) {
      return null;
    }
    return findNextUnavailableAfter(checkIn, unavailableSet);
  }, [checkIn, checkOut, unavailableSet]);

  const secondMonth = useMemo(() => addMonths(baseMonth, 1), [baseMonth]);
  const showSecondMonth = compareYearMonth(secondMonth, maxMonth) <= 0;

  const visibleMonths = useMemo(() => {
    const months: Array<{ ym: YearMonth; desktopOnly: boolean }> = [
      { ym: baseMonth, desktopOnly: false },
    ];
    if (showSecondMonth) {
      months.push({ ym: secondMonth, desktopOnly: true });
    }
    return months;
  }, [baseMonth, secondMonth, showSecondMonth]);

  const canGoPrev = compareYearMonth(baseMonth, minMonth) > 0;
  const canGoNext = compareYearMonth(baseMonth, maxMonth) < 0;

  const visibleSpecialRates = useMemo(() => {
    const basePrefix = `${baseMonth.year}-${String(baseMonth.month).padStart(2, "0")}`;
    const secondPrefix = showSecondMonth
      ? `${secondMonth.year}-${String(secondMonth.month).padStart(2, "0")}`
      : null;

    return specialRates
      .filter((rate) => {
        if (rate.rate_date < todayIso) {
          return false;
        }
        const prefix = rate.rate_date.slice(0, 7);
        return prefix === basePrefix || (secondPrefix !== null && prefix === secondPrefix);
      })
      .map((rate) => ({
        ...rate,
        desktopOnly: rate.rate_date.slice(0, 7) !== basePrefix,
      }));
  }, [baseMonth, secondMonth, showSecondMonth, specialRates, todayIso]);

  const hasBaseMonthSpecialRates = useMemo(
    () => visibleSpecialRates.some((rate) => !rate.desktopOnly),
    [visibleSpecialRates]
  );

  const nightsCount =
    checkIn && checkOut ? diffDaysIso(checkIn, checkOut) : null;

  const weekendLabel = useMemo(
    () => formatWeekendNightsLabel(weekendNights),
    [weekendNights]
  );

  function handleDayClick(isoDate: string) {
    const next = selectCalendarDate({
      clickedIso: isoDate,
      checkIn,
      checkOut,
      todayIso,
      rangeTo,
      maxNightsOnline,
      unavailableSet,
    });
    onChangeRange(next);
    if (next.checkOut) {
      setHoveredDate(null);
    }
  }

  function handleResetDates() {
    onChangeRange({ checkIn: null, checkOut: null });
    setHoveredDate(null);
  }

  return (
    <Card>
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <CalendarDaysIcon
            strokeWidth={1.5}
            className="size-4 text-primary"
            aria-hidden="true"
          />
          <span>Pilih Tanggal Menginap</span>
        </CardTitle>
        <CardDescription>
          Check-in mulai pukul{" "}
          <span className="tabular-nums font-medium text-foreground">
            {checkInTime} WIB
          </span>{" "}
          &bull; Check-out pukul{" "}
          <span className="tabular-nums font-medium text-foreground">
            {checkOutTime} WIB
          </span>{" "}
          &bull; Maks.{" "}
          <span className="tabular-nums">{maxNightsOnline} malam</span>
        </CardDescription>
        {(checkIn || checkOut) && (
          <CardAction>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetDates}
            >
              <RotateCcwIcon data-icon="inline-start" strokeWidth={1.5} />
              Reset tanggal
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {/* Ringkasan tanggal terpilih */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={cn(
              "flex flex-col gap-0.5 rounded-md border px-3.5 py-2.5 transition-colors",
              checkIn
                ? "border-primary/40 bg-secondary/50"
                : "border-border bg-background/60"
            )}
          >
            <span className="text-xs font-medium text-muted-foreground">
              Check-in
            </span>
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {checkIn
                ? formatDateId(checkIn, { shortMonth: true })
                : "Pilih tanggal"}
            </span>
          </div>

          <div
            className={cn(
              "flex flex-col gap-0.5 rounded-md border px-3.5 py-2.5 transition-colors",
              checkOut
                ? "border-primary/40 bg-secondary/50"
                : checkIn
                  ? "border-primary bg-card"
                  : "border-border bg-background/60"
            )}
          >
            <span className="text-xs font-medium text-muted-foreground">
              Check-out
              {nightsCount ? (
                <span className="ml-1.5 font-normal text-primary tabular-nums">
                  ({nightsCount} malam)
                </span>
              ) : null}
            </span>
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {checkOut
                ? formatDateId(checkOut, { shortMonth: true })
                : checkIn
                  ? "Pilih check-out"
                  : "Pilih tanggal"}
            </span>
          </div>
        </div>

        {/* Panduan kontekstual saat memilih tanggal check-out */}
        {checkIn && !checkOut ? (
          <div className="rounded-md border border-border bg-secondary/60 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Pilih tanggal <strong className="font-medium text-foreground">check-out</strong>{" "}
            setelah{" "}
            <span className="font-medium text-foreground tabular-nums">
              {formatDateId(checkIn, { shortMonth: true })}
            </span>
            .
            {nextUnavailableAfterCheckIn ? (
              <>
                {" "}
                Tanggal{" "}
                <span className="font-medium text-primary tabular-nums">
                  {formatDateId(nextUnavailableAfterCheckIn, {
                    shortMonth: true,
                  })}
                </span>{" "}
                bertanda garis putus-putus tetap dapat dipilih khusus sebagai
                tanggal check-out (sebelum tamu berikutnya check-in).
              </>
            ) : null}
          </div>
        ) : null}

        {/* Navigasi Bulan */}
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setBaseMonth((prev) => addMonths(prev, -1))}
            disabled={!canGoPrev || isRefreshing}
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeftIcon strokeWidth={1.5} />
          </Button>

          <p className="text-sm font-medium text-foreground">
            <span className="md:hidden">{formatMonthYearId(baseMonth)}</span>
            <span className="hidden md:inline">
              {showSecondMonth
                ? `${formatMonthYearId(baseMonth)} — ${formatMonthYearId(secondMonth)}`
                : formatMonthYearId(baseMonth)}
            </span>
          </p>

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setBaseMonth((prev) => addMonths(prev, 1))}
            disabled={!canGoNext || isRefreshing}
            aria-label="Bulan berikutnya"
          >
            <ChevronRightIcon strokeWidth={1.5} />
          </Button>
        </div>

        {/* Grid Kalender: 2 bulan di desktop (md+), 1 bulan di mobile */}
        <div
          className={cn(
            "grid grid-cols-1 gap-6 transition-opacity duration-150",
            showSecondMonth && "md:grid-cols-2",
            isRefreshing && "opacity-60"
          )}
          onMouseLeave={() => setHoveredDate(null)}
        >
          {visibleMonths.map(({ ym, desktopOnly }) => {
            const cells = buildMonthGrid(ym);
            const monthKey = `${ym.year}-${ym.month}`;
            const monthTitle = formatMonthYearId(ym);

            return (
              <section
                key={monthKey}
                aria-label={`Kalender ${monthTitle}`}
                className={cn(
                  "flex flex-col gap-2",
                  desktopOnly && "hidden md:flex"
                )}
              >
                <h3 className="hidden text-center text-sm font-semibold text-foreground md:block">
                  {monthTitle}
                </h3>

                <div
                  role="row"
                  className="grid grid-cols-7 gap-1"
                  aria-hidden="true"
                >
                  {INDONESIAN_WEEKDAY_SHORT.map((dayName) => (
                    <div
                      key={dayName}
                      className="py-1 text-center text-xs font-medium text-muted-foreground"
                    >
                      {dayName}
                    </div>
                  ))}
                </div>

                <div role="grid" className="grid grid-cols-7 gap-1">
                  {cells.map((cell, idx) => {
                    if (!cell) {
                      return (
                        <div
                          key={`${monthKey}-empty-${idx}`}
                          aria-hidden="true"
                          className="h-10"
                        />
                      );
                    }

                    const evalResult = evaluateCalendarDay({
                      isoDate: cell.isoDate,
                      todayIso,
                      rangeTo,
                      maxNightsOnline,
                      unavailableSet,
                      checkIn,
                      checkOut,
                      hoveredDate,
                      nextUnavailableAfterCheckIn,
                    });

                    const specialRate = specialRateMap.get(cell.isoDate);
                    const unavailableReason = unavailableMap.get(cell.isoDate);
                    const isSelectedEdge =
                      evalResult.isCheckIn || evalResult.isCheckOut;
                    const isToday = cell.isoDate === todayIso;
                    const showSpecialDot =
                      Boolean(specialRate) &&
                      !evalResult.isPast &&
                      !evalResult.isOutOfWindow &&
                      (!evalResult.isUnavailable ||
                        evalResult.isSelectableAsCheckOutOnly);

                    let statusText = "Tersedia";
                    if (evalResult.isPast) {
                      statusText = "Tanggal sudah terlewat";
                    } else if (evalResult.isSelectableAsCheckOutOnly) {
                      statusText =
                        "Tersedia khusus untuk tanggal check-out (sebelum tamu berikutnya check-in)";
                    } else if (evalResult.isUnavailable) {
                      statusText =
                        unavailableReason === "blocked"
                          ? "Tidak tersedia (jadwal diblokir pengelola)"
                          : "Tidak tersedia (sudah dipesan)";
                    } else if (evalResult.isBlockedByCrossing) {
                      statusText =
                        "Tidak dapat dipilih karena melewati tanggal yang sudah terpesan";
                    } else if (evalResult.isBeyondMaxStay) {
                      statusText = `Melebihi batas maksimal ${maxNightsOnline} malam`;
                    } else if (evalResult.isCheckIn) {
                      statusText = "Dipilih sebagai tanggal check-in";
                    } else if (evalResult.isCheckOut) {
                      statusText = "Dipilih sebagai tanggal check-out";
                    }

                    const specialText = specialRate
                      ? ` • Peak Season (${specialRate.label}: ${formatRupiah(specialRate.nightly_price)}/malam)`
                      : "";

                    const fullDateLabel = formatDateId(cell.isoDate, {
                      includeWeekday: true,
                    });
                    const ariaLabel = `${fullDateLabel} — ${statusText}${specialText}`;

                    const cellState = isSelectedEdge
                      ? evalResult.isCheckIn
                        ? "check-in"
                        : "check-out"
                      : evalResult.isInRange
                        ? "in-range"
                        : evalResult.isSelectableAsCheckOutOnly
                          ? "checkout-only"
                          : evalResult.isUnavailable
                            ? unavailableReason ?? "booked"
                            : evalResult.isDisabled
                              ? "disabled"
                              : "available";

                    return (
                      <button
                        key={cell.isoDate}
                        type="button"
                        disabled={evalResult.isDisabled || isRefreshing}
                        data-date={cell.isoDate}
                        data-state={cellState}
                        data-peak={specialRate ? "true" : undefined}
                        aria-label={ariaLabel}
                        aria-pressed={isSelectedEdge}
                        title={
                          specialRate && !evalResult.isPast
                            ? `${specialRate.label} (${formatRupiah(specialRate.nightly_price)}/malam)`
                            : evalResult.isSelectableAsCheckOutOnly
                              ? "Tersedia khusus untuk tanggal check-out"
                              : evalResult.isUnavailable && !evalResult.isPast
                                ? unavailableReason === "blocked"
                                  ? "Tanggal diblokir pengelola"
                                  : "Tanggal sudah dipesan"
                                : undefined
                        }
                        onClick={() => handleDayClick(cell.isoDate)}
                        onMouseEnter={() => {
                          if (!evalResult.isDisabled) {
                            setHoveredDate(cell.isoDate);
                          }
                        }}
                        className={cn(
                          "relative flex h-10 w-full flex-col items-center justify-center rounded-md text-sm tabular-nums transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                          isSelectedEdge &&
                            "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover",
                          !isSelectedEdge &&
                            (evalResult.isInRange ||
                              evalResult.isInHoverPreview) &&
                            "bg-primary/12 font-medium text-foreground",
                          !isSelectedEdge &&
                            evalResult.isSelectableAsCheckOutOnly &&
                            "cursor-pointer border border-dashed border-primary bg-card font-medium text-primary hover:bg-primary/10",
                          !isSelectedEdge &&
                            !evalResult.isSelectableAsCheckOutOnly &&
                            evalResult.isUnavailable &&
                            !evalResult.isPast &&
                            "cursor-not-allowed bg-secondary/85 text-muted-foreground/55 line-through",
                          !isSelectedEdge &&
                            evalResult.isDisabled &&
                            (!evalResult.isUnavailable || evalResult.isPast) &&
                            "cursor-not-allowed text-muted-foreground/40",
                          !isSelectedEdge &&
                            !evalResult.isDisabled &&
                            !evalResult.isInRange &&
                            !evalResult.isInHoverPreview &&
                            !evalResult.isSelectableAsCheckOutOnly &&
                            "cursor-pointer text-foreground hover:bg-secondary",
                          isToday &&
                            !isSelectedEdge &&
                            "font-semibold underline decoration-primary/50 underline-offset-4"
                        )}
                      >
                        <span className="leading-none">{cell.dayNumber}</span>
                        {showSpecialDot ? (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "mt-1 size-1.5 rounded-full",
                              isSelectedEdge
                                ? "bg-primary-foreground/90"
                                : "bg-accent-terracotta"
                            )}
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Info Peak Season pada bulan aktif jika ada */}
        {visibleSpecialRates.length > 0 ? (
          <div
            className={cn(
              "rounded-md border border-border bg-secondary/50 px-3.5 py-2.5",
              !hasBaseMonthSpecialRates && "hidden md:block"
            )}
          >
            <p className="mb-1.5 flex items-center gap-2 text-xs font-medium text-foreground">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-accent-terracotta"
              />
              <span>Tarif Tanggal Khusus (Peak Season) pada periode tampil</span>
            </p>
            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              {visibleSpecialRates.slice(0, 6).map((rate) => (
                <li
                  key={rate.rate_date}
                  className={cn(
                    "flex items-center justify-between gap-3",
                    rate.desktopOnly && "hidden md:flex"
                  )}
                >
                  <span className="truncate">
                    <span className="tabular-nums text-foreground">
                      {formatDateId(rate.rate_date, { shortMonth: true })}
                    </span>{" "}
                    &mdash; {rate.label}
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-medium text-accent-terracotta tabular-nums">
                    {formatRupiah(rate.nightly_price)}/malam
                  </span>
                </li>
              ))}
              {visibleSpecialRates.length > 6 ? (
                <li className="text-muted-foreground">
                  +{visibleSpecialRates.length - 6} tanggal khusus lainnya pada
                  periode ini
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}

        {dateError ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {dateError}
          </p>
        ) : null}

        <Separator />

        {/* Legenda & Ringkasan Tarif Reguler */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-3 rounded-sm border border-border bg-card"
              />
              Tersedia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-3 rounded-sm bg-primary"
              />
              Dipilih
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-3 rounded-sm bg-secondary border border-border"
              />
              Tidak Tersedia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-accent-terracotta"
              />
              Peak Season
            </span>
          </div>

          <p className="text-xs text-muted-foreground tabular-nums">
            Hari Biasa{" "}
            <strong className="font-medium text-foreground">
              {formatRupiah(weekdayPrice)}
            </strong>
            /mlm &bull; Akhir Pekan ({weekendLabel}){" "}
            <strong className="font-medium text-foreground">
              {formatRupiah(weekendPrice)}
            </strong>
            /mlm
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
