"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  formatDateId,
  formatRupiah,
  getIndonesianTimeZoneAbbr,
} from "@/lib/format";
import {
  INDONESIAN_WEEKDAY_SHORT,
  addDaysIso,
  addMonths,
  buildMonthGrid,
  chunkMonthCellsIntoWeeks,
  compareYearMonth,
  diffDaysIso,
  evaluateCalendarDay,
  findNextUnavailableAfter,
  formatMonthYearId,
  formatWeekendNightsLabel,
  getMaxNavigableMonth,
  getSelectableCheckoutOnlyDate,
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
  timeZone?: string;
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
  timeZone,
  unavailableDates,
  specialRates,
  checkIn,
  checkOut,
  onChangeRange,
  isRefreshing = false,
  dateError,
}: AvailabilityCalendarProps) {
  const minMonth = useMemo(() => getYearMonthFromIso(todayIso), [todayIso]);
  const maxCheckOutIso = useMemo(() => addDaysIso(rangeTo, 1), [rangeTo]);
  const maxMonth = useMemo(() => getMaxNavigableMonth(rangeTo), [rangeTo]);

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
  const pendingFocusIsoRef = useRef<string | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const focusIso = pendingFocusIsoRef.current;
    if (!focusIso || !gridContainerRef.current) {
      return;
    }
    const target = gridContainerRef.current.querySelector<HTMLButtonElement>(
      `button[data-date="${focusIso}"]:not(:disabled)`
    );
    if (target) {
      target.focus();
      pendingFocusIsoRef.current = null;
    }
  }, [baseMonth]);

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

  const selectableCheckoutOnlyDate = useMemo(
    () =>
      getSelectableCheckoutOnlyDate({
        checkIn,
        checkOut,
        rangeTo,
        maxNightsOnline,
        nextUnavailableAfterCheckIn,
      }),
    [
      checkIn,
      checkOut,
      maxNightsOnline,
      nextUnavailableAfterCheckIn,
      rangeTo,
    ]
  );

  const selectableCheckoutOnlyReason = selectableCheckoutOnlyDate
    ? unavailableMap.get(selectableCheckoutOnlyDate) ?? "booked"
    : null;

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

  const { mobileSpecialRates, desktopSpecialRates } = useMemo(() => {
    const basePrefix = `${baseMonth.year}-${String(baseMonth.month).padStart(2, "0")}`;
    const secondPrefix = showSecondMonth
      ? `${secondMonth.year}-${String(secondMonth.month).padStart(2, "0")}`
      : null;

    const mobileList: PublicSpecialRate[] = [];
    const desktopList: PublicSpecialRate[] = [];

    for (const rate of specialRates) {
      if (rate.rate_date < todayIso) {
        continue;
      }
      const prefix = rate.rate_date.slice(0, 7);
      if (prefix === basePrefix) {
        mobileList.push(rate);
        desktopList.push(rate);
      } else if (secondPrefix !== null && prefix === secondPrefix) {
        desktopList.push(rate);
      }
    }

    return {
      mobileSpecialRates: mobileList,
      desktopSpecialRates: desktopList,
    };
  }, [baseMonth, secondMonth, showSecondMonth, specialRates, todayIso]);

  const nightsCount =
    checkIn && checkOut ? diffDaysIso(checkIn, checkOut) : null;

  const weekendLabel = useMemo(
    () => formatWeekendNightsLabel(weekendNights),
    [weekendNights]
  );

  function handleDayKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    isoDate: string
  ) {
    let dayDelta: number | null = null;
    let monthDelta: number | null = null;

    switch (event.key) {
      case "ArrowRight":
        dayDelta = 1;
        break;
      case "ArrowLeft":
        dayDelta = -1;
        break;
      case "ArrowDown":
        dayDelta = 7;
        break;
      case "ArrowUp":
        dayDelta = -7;
        break;
      case "Home": {
        const dow = new Date(`${isoDate}T12:00:00Z`).getUTCDay();
        dayDelta = -dow;
        break;
      }
      case "End": {
        const dow = new Date(`${isoDate}T12:00:00Z`).getUTCDay();
        dayDelta = 6 - dow;
        break;
      }
      case "PageDown":
        monthDelta = 1;
        break;
      case "PageUp":
        monthDelta = -1;
        break;
      default:
        return;
    }

    event.preventDefault();

    let candidateIso: string;
    if (monthDelta !== null) {
      const currentYm = getYearMonthFromIso(isoDate);
      const targetYm = addMonths(currentYm, monthDelta);
      const clampedYm =
        compareYearMonth(targetYm, minMonth) < 0
          ? minMonth
          : compareYearMonth(targetYm, maxMonth) > 0
            ? maxMonth
            : targetYm;
      const dayNum = Number(isoDate.slice(8, 10));
      const daysInTarget = new Date(
        Date.UTC(clampedYm.year, clampedYm.month, 0, 12, 0, 0)
      ).getUTCDate();
      const clampedDay = Math.min(dayNum, daysInTarget);
      candidateIso = `${clampedYm.year}-${String(clampedYm.month).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
    } else {
      candidateIso = addDaysIso(isoDate, dayDelta ?? 0);
    }

    const direction = (monthDelta ?? dayDelta ?? 1) >= 0 ? 1 : -1;
    const isDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px)").matches;

    // Cari tanggal aktif terdekat searah navigasi (lewati tanggal disabled/terpesan)
    for (let step = 0; step < 62; step += 1) {
      if (candidateIso < todayIso || candidateIso > maxCheckOutIso) {
        return;
      }
      const evalCandidate = evaluateCalendarDay({
        isoDate: candidateIso,
        todayIso,
        rangeTo,
        maxNightsOnline,
        unavailableSet,
        checkIn,
        checkOut,
        hoveredDate: null,
        nextUnavailableAfterCheckIn,
      });

      if (!evalCandidate.isDisabled) {
        const targetYm = getYearMonthFromIso(candidateIso);
        const visibleEndYm =
          isDesktop && showSecondMonth ? secondMonth : baseMonth;

        if (compareYearMonth(targetYm, baseMonth) < 0) {
          pendingFocusIsoRef.current = candidateIso;
          setBaseMonth(targetYm);
        } else if (compareYearMonth(targetYm, visibleEndYm) > 0) {
          const nextBase = isDesktop ? addMonths(targetYm, -1) : targetYm;
          const clampedBase =
            compareYearMonth(nextBase, minMonth) < 0 ? minMonth : nextBase;
          pendingFocusIsoRef.current = candidateIso;
          setBaseMonth(clampedBase);
        } else {
          const btn = gridContainerRef.current?.querySelector<HTMLButtonElement>(
            `button[data-date="${candidateIso}"]:not(:disabled)`
          );
          if (btn) {
            btn.focus();
          }
        }
        return;
      }

      candidateIso = addDaysIso(candidateIso, direction);
    }
  }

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
    <Card className="rounded-2xl">
      <CardHeader className="border-b border-border">
        <CardTitle as="h2" className="flex items-center gap-2">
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
            {checkInTime} {getIndonesianTimeZoneAbbr(timeZone)}
          </span>{" "}
          &bull; Check-out pukul{" "}
          <span className="tabular-nums font-medium text-foreground">
            {checkOutTime} {getIndonesianTimeZoneAbbr(timeZone)}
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
        <div className="-mx-(--card-spacing) -mt-(--card-spacing) grid grid-cols-2 divide-x divide-border border-b border-border bg-secondary/35">
          <div
            className={cn(
              "flex flex-col gap-0.5 px-(--card-spacing) py-3 transition-colors",
              checkIn && "bg-secondary/65"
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
              "flex flex-col gap-0.5 px-(--card-spacing) py-3 transition-colors",
              checkOut
                ? "bg-secondary/65"
                : checkIn
                  ? "bg-card"
                  : undefined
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
            {selectableCheckoutOnlyDate ? (
              <>
                {" "}
                Tanggal{" "}
                <span className="font-medium text-primary tabular-nums">
                  {formatDateId(selectableCheckoutOnlyDate, {
                    shortMonth: true,
                  })}
                </span>{" "}
                bertanda garis putus-putus tetap dapat dipilih khusus sebagai
                tanggal check-out (
                {selectableCheckoutOnlyReason === "blocked"
                  ? "sebelum jadwal blokir pengelola"
                  : "sebelum tamu berikutnya check-in"}
                ).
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
          ref={gridContainerRef}
          className={cn(
            "grid grid-cols-1 gap-6 transition-opacity duration-150",
            showSecondMonth && "md:grid-cols-2",
            isRefreshing && "opacity-60"
          )}
          onMouseLeave={() => setHoveredDate(null)}
        >
          {visibleMonths.map(({ ym, desktopOnly }) => {
            const cells = buildMonthGrid(ym);
            const weeks = chunkMonthCellsIntoWeeks(cells);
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
                  role="grid"
                  aria-label={`Tanggal ${monthTitle}`}
                  className="flex flex-col gap-1"
                >
                  <div role="row" className="grid grid-cols-7 gap-1">
                    {INDONESIAN_WEEKDAY_SHORT.map((dayName) => (
                      <div
                        key={dayName}
                        role="columnheader"
                        className="py-1 text-center text-xs font-medium text-muted-foreground"
                      >
                        {dayName}
                      </div>
                    ))}
                  </div>

                  {weeks.map((week, weekIdx) => (
                    <div
                      key={`${monthKey}-week-${weekIdx}`}
                      role="row"
                      className="grid grid-cols-7 gap-1"
                    >
                      {week.map((cell, dayIdx) => {
                        if (!cell) {
                          return (
                            <div
                              key={`${monthKey}-empty-${weekIdx}-${dayIdx}`}
                              role="gridcell"
                              aria-disabled="true"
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
                        const unavailableReason = unavailableMap.get(
                          cell.isoDate
                        );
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
                            unavailableReason === "blocked"
                              ? "Tersedia khusus untuk tanggal check-out (sebelum jadwal blokir pengelola)"
                              : "Tersedia khusus untuk tanggal check-out (sebelum tamu berikutnya check-in)";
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
                          <div
                            key={cell.isoDate}
                            role="gridcell"
                            aria-selected={
                              isSelectedEdge || evalResult.isInRange
                            }
                          >
                            <button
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
                                    : evalResult.isUnavailable &&
                                        !evalResult.isPast
                                      ? unavailableReason === "blocked"
                                        ? "Tanggal diblokir pengelola"
                                        : "Tanggal sudah dipesan"
                                      : undefined
                              }
                              onClick={() => handleDayClick(cell.isoDate)}
                              onKeyDown={(event) =>
                                handleDayKeyDown(event, cell.isoDate)
                              }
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
                                  (!evalResult.isUnavailable ||
                                    evalResult.isPast) &&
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
                              <span className="leading-none">
                                {cell.dayNumber}
                              </span>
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
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* Info Peak Season pada bulan aktif (terpisah mobile 1-bulan vs desktop 2-bulan agar hitungan tidak bocor) */}
        {mobileSpecialRates.length > 0 ? (
          <div className="rounded-md border border-border bg-secondary/50 px-3.5 py-2.5 md:hidden">
            <p className="mb-1.5 flex items-center gap-2 text-xs font-medium text-foreground">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-accent-terracotta"
              />
              <span>Tarif Tanggal Khusus (Peak Season) pada periode tampil</span>
            </p>
            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              {mobileSpecialRates.slice(0, 6).map((rate) => (
                <li
                  key={rate.rate_date}
                  className="flex items-center justify-between gap-3"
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
              {mobileSpecialRates.length > 6 ? (
                <li className="text-muted-foreground tabular-nums">
                  +{mobileSpecialRates.length - 6} tanggal khusus lainnya pada
                  bulan ini
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}

        {desktopSpecialRates.length > 0 ? (
          <div className="hidden rounded-md border border-border bg-secondary/50 px-3.5 py-2.5 md:block">
            <p className="mb-1.5 flex items-center gap-2 text-xs font-medium text-foreground">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-accent-terracotta"
              />
              <span>Tarif Tanggal Khusus (Peak Season) pada periode tampil</span>
            </p>
            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              {desktopSpecialRates.slice(0, 6).map((rate) => (
                <li
                  key={rate.rate_date}
                  className="flex items-center justify-between gap-3"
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
              {desktopSpecialRates.length > 6 ? (
                <li className="text-muted-foreground tabular-nums">
                  +{desktopSpecialRates.length - 6} tanggal khusus lainnya pada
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
