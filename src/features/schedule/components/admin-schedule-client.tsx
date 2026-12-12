"use client";

import { useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import {
  ArrowRightIcon,
  BanIcon,
  BedDoubleIcon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PhoneIcon,
  PlusIcon,
  TagIcon,
  UsersIcon,
} from "lucide-react";
import {
  BookingStatusBadge,
  PaymentSummaryBadgeTag,
} from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import {
  addDaysIso,
  addMonths,
  formatMonthYearId,
  formatWeekendNightsLabel,
  getYearMonthFromIso,
  INDONESIAN_WEEKDAY_SHORT,
} from "@/features/availability/calendar-utils";
import {
  buildScheduleMonthDays,
  formatGuestNameSnippet,
  formatYearMonthParam,
  getBlockedInclusiveLastNight,
} from "@/features/schedule/calendar-helpers";
import { ScheduleListsSection } from "@/features/schedule/components/schedule-lists-section";
import type {
  AdminSchedulePageData,
  ScheduleActiveBookingStatus,
  ScheduleDayDetail,
  ScheduleSpecialRate,
} from "@/features/schedule/types";

const preloadBlockedDateDialog = () =>
  import("@/features/schedule/components/blocked-date-dialog");
const preloadSpecialRateDialog = () =>
  import("@/features/schedule/components/special-rate-dialog");

const LazyBlockedDateDialog = dynamic(
  () =>
    preloadBlockedDateDialog().then((mod) => ({
      default: mod.BlockedDateDialog,
    })),
  { ssr: false }
);

const LazySpecialRateDialog = dynamic(
  () =>
    preloadSpecialRateDialog().then((mod) => ({
      default: mod.SpecialRateDialog,
    })),
  { ssr: false }
);
import {
  formatDateId,
  formatDateRangeId,
  formatRupiah,
  getIndonesianTimeZoneAbbr,
} from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";

interface AdminScheduleClientProps {
  data: AdminSchedulePageData;
}

const BOOKING_CHIP_CLASSES: Record<ScheduleActiveBookingStatus, string> = {
  confirmed:
    "border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground",
  awaiting_confirmation:
    "border-status-info-border bg-status-info text-status-info-foreground",
  awaiting_payment:
    "border-status-pending-border bg-status-pending text-status-pending-foreground",
};

const BOOKING_DOT_CLASSES: Record<ScheduleActiveBookingStatus, string> = {
  confirmed: "bg-status-confirmed-foreground",
  awaiting_confirmation: "bg-status-info-foreground",
  awaiting_payment: "bg-status-pending-foreground",
};

export function AdminScheduleClient({ data }: AdminScheduleClientProps) {
  const router = useRouter();
  const [isMonthPending, startMonthTransition] = useTransition();
  const currentYm = useMemo(
    () => ({ year: data.year, month: data.month }),
    [data.year, data.month]
  );
  const todayYm = useMemo(
    () => getYearMonthFromIso(data.todayIso),
    [data.todayIso]
  );
  const isCurrentMonth =
    currentYm.year === todayYm.year && currentYm.month === todayYm.month;

  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    data.rooms[0]?.id ?? ""
  );
  const [selectedUnitId, setSelectedUnitId] = useState<string>("all");
  const selectedRoom = useMemo(
    () =>
      data.rooms.find((room) => room.id === selectedRoomId) ??
      data.rooms[0] ??
      null,
    [data.rooms, selectedRoomId]
  );

  const selectedRoomUnits = useMemo(
    () => selectedRoom?.units ?? [],
    [selectedRoom]
  );
  const effectiveUnitId = useMemo(() => {
    if (selectedUnitId === "all") return "all";
    return selectedRoomUnits.some((u) => u.id === selectedUnitId)
      ? selectedUnitId
      : "all";
  }, [selectedRoomUnits, selectedUnitId]);

  const activeWeekdayPrice =
    selectedRoom?.weekday_price ?? data.villa.weekday_price;
  const activeWeekendPrice =
    selectedRoom?.weekend_price ?? data.villa.weekend_price;

  const filteredMonthBookings = useMemo(() => {
    if (!selectedRoom) return data.monthBookings;
    return data.monthBookings.filter((b) => {
      if (b.room_id !== selectedRoom.id) return false;
      if (effectiveUnitId !== "all" && b.room_unit_id !== effectiveUnitId) {
        return false;
      }
      return true;
    });
  }, [data.monthBookings, effectiveUnitId, selectedRoom]);

  const filteredBlockedDates = useMemo(() => {
    if (!selectedRoom) return data.blockedDates;
    return data.blockedDates.filter((bd) => {
      if (bd.room_id === null && bd.room_unit_id === null) return true;
      if (effectiveUnitId !== "all") {
        if (bd.room_unit_id !== null) return bd.room_unit_id === effectiveUnitId;
        return bd.room_id === selectedRoom.id;
      }
      return bd.room_id === selectedRoom.id;
    });
  }, [data.blockedDates, effectiveUnitId, selectedRoom]);

  const monthCells = useMemo(
    () =>
      buildScheduleMonthDays({
        yearMonth: currentYm,
        todayIso: data.todayIso,
        weekdayPrice: activeWeekdayPrice,
        weekendPrice: activeWeekendPrice,
        weekendNights: data.villa.weekend_nights,
        bookings: filteredMonthBookings,
        blockedDates: filteredBlockedDates,
        specialRates: data.specialRates,
        selectedRoomId: selectedRoom?.id ?? null,
      }),
    [
      activeWeekdayPrice,
      activeWeekendPrice,
      currentYm,
      data.specialRates,
      data.todayIso,
      data.villa.weekend_nights,
      filteredBlockedDates,
      filteredMonthBookings,
      selectedRoom,
    ]
  );

  // Mobile selected day (default today if in month, else first day of month)
  const defaultMobileIso = useMemo(() => {
    const todayCell = monthCells.find((c) => c?.isToday);
    if (todayCell) return todayCell.isoDate;
    const firstCell = monthCells.find((c) => c !== null);
    return firstCell?.isoDate ?? data.todayIso;
  }, [monthCells, data.todayIso]);

  const [mobileSelectedIso, setMobileSelectedIso] =
    useState<string>(defaultMobileIso);

  const selectedMobileDay = useMemo(
    () =>
      monthCells.find((c) => c?.isoDate === mobileSelectedIso) ??
      monthCells.find((c) => c !== null) ??
      null,
    [monthCells, mobileSelectedIso]
  );

  // Dialog states
  const [inspectedDay, setInspectedDay] = useState<ScheduleDayDetail | null>(
    null
  );

  const [blockDialogState, setBlockDialogState] = useState<{
    open: boolean;
    key: number;
    startDate: string;
    endDate: string;
  }>({
    open: false,
    key: 0,
    startDate: data.todayIso,
    endDate: addDaysIso(data.todayIso, 1),
  });

  const [specialRateDialogState, setSpecialRateDialogState] = useState<{
    open: boolean;
    key: number;
    startDate: string;
    endDate?: string;
    price?: number;
    label?: string;
    roomId?: string | null;
    editingExisting: boolean;
  }>({
    open: false,
    key: 0,
    startDate: data.todayIso,
    roomId: data.rooms[0]?.id ?? null,
    editingExisting: false,
  });

  function getMonthHref(delta: number) {
    const target = addMonths(currentYm, delta);
    return `/admin/jadwal?bulan=${formatYearMonthParam(target)}`;
  }

  function navigateToMonth(delta: number) {
    const href = getMonthHref(delta);
    startMonthTransition(() => {
      router.push(href);
    });
  }

  function prefetchMonth(delta: number) {
    router.prefetch(getMonthHref(delta));
  }

  function navigateToTodayMonth() {
    startMonthTransition(() => {
      router.push("/admin/jadwal");
    });
  }

  function openNewBlockDialog(prefillStart?: string) {
    const start = prefillStart ?? data.todayIso;
    setBlockDialogState((prev) => ({
      open: true,
      key: prev.key + 1,
      startDate: start,
      endDate: addDaysIso(start, 1),
    }));
  }

  function openNewSpecialRateDialog(prefillDate?: string, existing?: ScheduleSpecialRate | null) {
    const start = prefillDate ?? data.todayIso;
    setSpecialRateDialogState((prev) => ({
      open: true,
      key: prev.key + 1,
      startDate: start,
      endDate: start,
      price: existing ? existing.nightly_price : undefined,
      label: existing ? existing.label : "",
      roomId: existing ? existing.room_id : (selectedRoom?.id ?? null),
      editingExisting: Boolean(existing),
    }));
  }

  const monthStats = useMemo(() => {
    let bookedNights = 0;
    let blockedNights = 0;
    let specialDays = 0;
    let availableNights = 0;

    for (const cell of monthCells) {
      if (!cell) continue;
      if (cell.specialRate) specialDays += 1;
      if (cell.booking) {
        bookedNights += 1;
      } else if (cell.blockedDates.length > 0) {
        blockedNights += 1;
      } else {
        availableNights += 1;
      }
    }

    return { bookedNights, blockedNights, specialDays, availableNights };
  }, [monthCells]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header Halaman */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Manajemen Jadwal Kamar
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {selectedRoom ? (
              <>
                <span className="font-semibold text-foreground">
                  {selectedRoom.name}
                </span>{" "}
                &bull; Tarif reguler:{" "}
                {activeWeekdayPrice === activeWeekendPrice ? (
                  <span className="font-medium text-foreground">
                    {formatRupiah(activeWeekdayPrice)}/malam (flat)
                  </span>
                ) : (
                  <>
                    Hari Biasa{" "}
                    <span className="font-medium text-foreground">
                      {formatRupiah(activeWeekdayPrice)}
                    </span>{" "}
                    &bull; Akhir Pekan (
                    {formatWeekendNightsLabel(data.villa.weekend_nights)}){" "}
                    <span className="font-medium text-foreground">
                      {formatRupiah(activeWeekendPrice)}
                    </span>
                  </>
                )}
              </>
            ) : (
              <>
                Tarif reguler: Hari Biasa{" "}
                <span className="font-medium text-foreground">
                  {formatRupiah(data.villa.weekday_price)}
                </span>{" "}
                &bull; Akhir Pekan (
                {formatWeekendNightsLabel(data.villa.weekend_nights)}){" "}
                <span className="font-medium text-foreground">
                  {formatRupiah(data.villa.weekend_price)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onMouseEnter={preloadBlockedDateDialog}
            onFocus={preloadBlockedDateDialog}
            onClick={() => openNewBlockDialog()}
            data-testid="open-blocked-date-dialog"
          >
            <BanIcon data-icon="inline-start" strokeWidth={1.5} />
            Blokir Tanggal
          </Button>
          <Button
            type="button"
            variant="default"
            onMouseEnter={preloadSpecialRateDialog}
            onFocus={preloadSpecialRateDialog}
            onClick={() => openNewSpecialRateDialog()}
            data-testid="open-special-rate-dialog"
          >
            <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
            Tarif Tanggal Khusus
          </Button>
        </div>
      </div>

      {/* Pemilih Tipe Kamar & Unit Fisik (instan 0ms) */}
      {data.rooms.length > 0 ? (
        <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3">
          <div
            role="tablist"
            aria-label="Pilih tipe kamar untuk melihat kalender jadwal"
            className="flex flex-wrap items-center gap-2"
          >
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <BedDoubleIcon strokeWidth={1.5} className="size-3.5 text-primary" />
              Tipe Kamar:
            </span>
            {data.rooms.map((room) => {
              const isActive = selectedRoom?.id === room.id;
              const roomBookingCount = data.monthBookings.filter(
                (b) => b.room_id === room.id
              ).length;
              return (
                <button
                  key={room.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setSelectedRoomId(room.id);
                    setSelectedUnitId("all");
                    setInspectedDay(null);
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring tabular-nums",
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <span>{room.name}</span>
                  <span
                    className={cn(
                      "text-[0.6875rem]",
                      isActive
                        ? "text-primary-foreground/80"
                        : "text-muted-foreground"
                    )}
                  >
                    ({formatRupiah(room.weekday_price).replace("Rp ", "")})
                  </span>
                  {roomBookingCount > 0 ? (
                    <span
                      className={cn(
                        "rounded-full px-1.5 text-[0.625rem] font-semibold",
                        isActive
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-primary/15 text-primary"
                      )}
                    >
                      {roomBookingCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {selectedRoomUnits.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5">
              <span className="mr-1 text-xs font-medium text-muted-foreground">
                Nomor Kamar:
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedUnitId("all");
                  setInspectedDay(null);
                }}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors tabular-nums",
                  effectiveUnitId === "all"
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                Semua Unit ({selectedRoomUnits.length})
              </button>
              {selectedRoomUnits.map((unit) => {
                const isUnitActive = effectiveUnitId === unit.id;
                const unitBookingCount = data.monthBookings.filter(
                  (b) => b.room_unit_id === unit.id
                ).length;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => {
                      setSelectedUnitId(unit.id);
                      setInspectedDay(null);
                    }}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors tabular-nums",
                      isUnitActive
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <span>{unit.unit_label}</span>
                    {unitBookingCount > 0 ? (
                      <span className="rounded-full bg-primary/15 px-1.5 text-[0.625rem] font-semibold text-primary">
                        {unitBookingCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Ringkasan Bulan Aktif (4 KPI Flat Hairline) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">Malam Tersedia</span>
          <span className="text-xl font-semibold text-foreground tabular-nums">
            {monthStats.availableNights}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">Malam Dipesan</span>
          <span className="text-xl font-semibold text-primary tabular-nums">
            {monthStats.bookedNights}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">Malam Diblokir</span>
          <span className="text-xl font-semibold text-foreground tabular-nums">
            {monthStats.blockedNights}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">
            Hari Tarif Khusus
          </span>
          <span className="text-xl font-semibold text-accent-terracotta tabular-nums">
            {monthStats.specialDays}
          </span>
        </div>
      </div>

      {/* Kartu Kalender Bulanan Interaktif */}
      <Card className="gap-0 py-0" data-testid="admin-schedule-calendar-card">
        <CardHeader className="flex flex-col gap-4 border-b border-border py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onMouseEnter={() => prefetchMonth(-1)}
              onFocus={() => prefetchMonth(-1)}
              onClick={() => navigateToMonth(-1)}
              disabled={isMonthPending}
              aria-label="Bulan sebelumnya"
              data-testid="calendar-prev-month"
            >
              <ChevronLeftIcon strokeWidth={1.5} />
            </Button>

            <CardTitle
              className="flex min-w-36 items-center justify-center gap-1.5 text-center text-base font-semibold tabular-nums"
              data-testid="calendar-month-label"
            >
              {isMonthPending ? <Spinner className="size-3.5" /> : null}
              <span>{formatMonthYearId(currentYm)}</span>
            </CardTitle>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onMouseEnter={() => prefetchMonth(1)}
              onFocus={() => prefetchMonth(1)}
              onClick={() => navigateToMonth(1)}
              disabled={isMonthPending}
              aria-label="Bulan berikutnya"
              data-testid="calendar-next-month"
            >
              <ChevronRightIcon strokeWidth={1.5} />
            </Button>

            {!isCurrentMonth ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onMouseEnter={() => router.prefetch("/admin/jadwal")}
                onClick={navigateToTodayMonth}
                disabled={isMonthPending}
              >
                Bulan Ini
              </Button>
            ) : null}
          </div>

          {/* Legenda Status Semantik */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border border-status-confirmed-border bg-status-confirmed" />
              Dikonfirmasi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border border-status-info-border bg-status-info" />
              Menunggu Konfirmasi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border border-status-pending-border bg-status-pending" />
              Menunggu Bayar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border border-status-neutral-border bg-status-neutral" />
              Diblokir
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-accent-terracotta" />
              Peak Season
            </span>
          </div>
        </CardHeader>

        {/* Desktop 7-Kolom Kalender Penuh */}
        <CardContent className="hidden p-0 md:block">
          <div className="grid grid-cols-7 border-b border-border bg-secondary/40">
            {INDONESIAN_WEEKDAY_SHORT.map((dayName, idx) => {
              const isWeekendCol = data.villa.weekend_nights.includes(idx);
              return (
                <div
                  key={dayName}
                  className={cn(
                    "px-3 py-2 text-xs font-medium tracking-[0.06em] uppercase",
                    isWeekendCol ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {dayName}
                </div>
              );
            })}
          </div>

          <div
            className="grid grid-cols-7"
            role="grid"
            aria-label={`Kalender jadwal ${formatMonthYearId(currentYm)}`}
          >
            {monthCells.map((cell, index) => {
              const isRightEdge = (index + 1) % 7 === 0;
              if (!cell) {
                return (
                  <div
                    key={`empty-${index}`}
                    className={cn(
                      "min-h-29 border-b border-border bg-secondary/20",
                      !isRightEdge && "border-r"
                    )}
                  />
                );
              }

              const primaryBlock = cell.blockedDates[0] ?? null;
              const isCheckInDay =
                cell.booking !== null && cell.booking.check_in === cell.isoDate;

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => setInspectedDay(cell)}
                  data-testid={`calendar-day-${cell.isoDate}`}
                  className={cn(
                    "group flex min-h-29 cursor-pointer flex-col justify-between gap-2 border-b border-border p-2.5 text-left transition-colors duration-150 outline-none hover:bg-secondary/35 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    !isRightEdge && "border-r",
                    cell.isPast && "bg-background/60",
                    cell.isToday && "bg-primary/5"
                  )}
                >
                  {/* Baris Atas: Nomor Tanggal + Penanda Hari Ini / Tipe Tarif */}
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                        cell.isToday
                          ? "bg-primary text-primary-foreground"
                          : cell.isPast
                            ? "text-muted-foreground"
                            : "text-foreground"
                      )}
                    >
                      {cell.dayNumber}
                    </span>

                    {cell.specialRate ? (
                      <span className="truncate rounded-full border border-accent-terracotta/30 bg-accent-terracotta/10 px-1.5 py-0.5 text-[0.6875rem] font-medium text-accent-terracotta">
                        Peak
                      </span>
                    ) : cell.effectiveRate.rate_type === "weekend" ? (
                      <span className="text-[0.6875rem] font-medium text-muted-foreground">
                        Akhir Pekan
                      </span>
                    ) : null}
                  </div>

                  {/* Baris Tengah: Status Booking / Blokir / Label Peak */}
                  <div className="flex min-w-0 flex-col gap-1">
                    {cell.bookings.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        <div
                          className={cn(
                            "flex flex-col gap-0.5 rounded-sm border px-1.5 py-1 text-[0.6875rem] leading-tight",
                            BOOKING_CHIP_CLASSES[cell.bookings[0].status]
                          )}
                        >
                          <span className="truncate font-semibold">
                            {formatGuestNameSnippet(cell.bookings[0].guest_name)}
                          </span>
                          <span className="truncate text-[0.6875rem] opacity-85 tabular-nums">
                            {cell.bookings[0].room_unit_label_snapshot
                              ? `${cell.bookings[0].room_unit_label_snapshot} • `
                              : ""}
                            {isCheckInDay
                              ? "Check-in"
                              : cell.bookings[0].booking_code}
                          </span>
                        </div>
                        {cell.bookings.length > 1 ? (
                          <span className="truncate rounded-sm border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-primary tabular-nums">
                            +{cell.bookings.length - 1} unit lain terisi
                          </span>
                        ) : null}
                      </div>
                    ) : primaryBlock ? (
                      <div className="flex flex-col gap-0.5 rounded-sm border border-status-neutral-border bg-status-neutral px-1.5 py-1 text-[0.6875rem] leading-tight text-status-neutral-foreground">
                        <span className="font-semibold">Diblokir</span>
                        <span className="truncate text-[0.6875rem]">
                          {primaryBlock.reason}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[0.6875rem] text-muted-foreground">
                        {cell.isPast ? "Berlalu" : "Tersedia"}
                      </span>
                    )}

                    {cell.specialRate ? (
                      <span className="truncate text-[0.6875rem] font-medium text-accent-terracotta">
                        {cell.specialRate.label}
                      </span>
                    ) : null}
                  </div>

                  {/* Baris Bawah: Tarif Malam Efektif */}
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <span
                      className={cn(
                        "text-[0.6875rem] font-medium tabular-nums",
                        cell.specialRate
                          ? "font-semibold text-accent-terracotta"
                          : "text-muted-foreground"
                      )}
                    >
                      {formatRupiah(cell.effectiveRate.price)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>

        {/* Mobile Compact Calendar + Selected Day Detail (390px-safe, nol overflow) */}
        <CardContent className="flex flex-col gap-4 p-4 md:hidden">
          <div className="grid grid-cols-7 gap-1 text-center">
            {INDONESIAN_WEEKDAY_SHORT.map((dayName) => (
              <div
                key={dayName}
                className="py-1 text-[0.6875rem] font-medium text-muted-foreground uppercase"
              >
                {dayName}
              </div>
            ))}

            {monthCells.map((cell, index) => {
              if (!cell) {
                return <div key={`m-empty-${index}`} className="h-11" />;
              }

              const isSelected = selectedMobileDay?.isoDate === cell.isoDate;
              const isBlocked = cell.blockedDates.length > 0;

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => setMobileSelectedIso(cell.isoDate)}
                  className={cn(
                    "flex h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border text-xs transition-colors",
                    isSelected
                      ? "border-primary bg-primary/10 font-semibold text-foreground"
                      : "border-transparent hover:bg-secondary/60",
                    cell.isToday && !isSelected && "border-primary/40",
                    cell.isPast && !isSelected && "text-muted-foreground"
                  )}
                >
                  <span className="tabular-nums">{cell.dayNumber}</span>
                  <div className="flex items-center gap-0.5">
                    {cell.booking ? (
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          BOOKING_DOT_CLASSES[cell.booking.status]
                        )}
                      />
                    ) : isBlocked ? (
                      <span className="size-1.5 rounded-full bg-status-neutral-foreground" />
                    ) : null}
                    {cell.specialRate ? (
                      <span className="size-1.5 rounded-full bg-accent-terracotta" />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedMobileDay ? (
            <div className="-mx-4 -mb-4 flex flex-col gap-3 border-t border-border bg-secondary/35 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-foreground tabular-nums">
                    {formatDateId(selectedMobileDay.isoDate, {
                      includeWeekday: true,
                      shortMonth: true,
                    })}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Tarif malam:{" "}
                    <strong
                      className={
                        selectedMobileDay.specialRate
                          ? "text-accent-terracotta"
                          : "text-foreground"
                      }
                    >
                      {formatRupiah(selectedMobileDay.effectiveRate.price)}
                    </strong>{" "}
                    ({selectedMobileDay.effectiveRate.label})
                  </span>
                </div>
                {selectedMobileDay.specialRate ? (
                  <Badge variant="pending">Peak Season</Badge>
                ) : null}
              </div>

              {selectedMobileDay.booking ? (
                <div className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {selectedMobileDay.booking.guest_name}
                    </span>
                    <BookingStatusBadge
                      status={selectedMobileDay.booking.status}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {selectedMobileDay.booking.booking_code} &bull;{" "}
                    {formatDateRangeId(
                      selectedMobileDay.booking.check_in,
                      selectedMobileDay.booking.check_out
                    )}{" "}
                    ({selectedMobileDay.booking.nights_count} malam)
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {formatRupiah(selectedMobileDay.booking.total_amount)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      render={
                        <Link
                          href={`/admin/pemesanan/${selectedMobileDay.booking.id}`}
                        />
                      }
                      nativeButton={false}
                    >
                      Detail Pesanan
                      <ArrowRightIcon
                        data-icon="inline-end"
                        strokeWidth={1.5}
                      />
                    </Button>
                  </div>
                </div>
              ) : selectedMobileDay.blockedDates.length > 0 ? (
                <div className="flex flex-col gap-1 rounded-md border border-status-neutral-border bg-status-neutral p-3 text-xs text-status-neutral-foreground">
                  <span className="font-semibold">Tanggal Diblokir</span>
                  {selectedMobileDay.blockedDates.map((bd) => (
                    <span key={bd.id}>{bd.reason}</span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Status: Tersedia untuk pemesanan.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {!selectedMobileDay.booking ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openNewBlockDialog(selectedMobileDay.isoDate)}
                  >
                    <BanIcon data-icon="inline-start" strokeWidth={1.5} />
                    Blokir Tanggal Ini
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    openNewSpecialRateDialog(
                      selectedMobileDay.isoDate,
                      selectedMobileDay.specialRate
                    )
                  }
                >
                  <TagIcon data-icon="inline-start" strokeWidth={1.5} />
                  {selectedMobileDay.specialRate
                    ? "Ubah Tarif Khusus"
                    : "Atur Tarif Khusus"}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Daftar Blokir Tanggal & Tarif Tanggal Khusus */}
      <ScheduleListsSection
        todayIso={data.todayIso}
        rooms={data.rooms}
        blockedDates={data.blockedDates}
        specialRates={data.specialRates}
        onOpenNewBlock={() => openNewBlockDialog()}
        onOpenNewSpecialRate={() => openNewSpecialRateDialog()}
        onEditSpecialRate={(rate) =>
          openNewSpecialRateDialog(rate.rate_date, rate)
        }
      />

      {/* Dialog Detail Tanggal / Ringkasan Pemesanan */}
      <Dialog
        open={inspectedDay !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setInspectedDay(null);
          }
        }}
      >
        <DialogContent
          className="sm:max-w-lg"
          data-testid="schedule-day-detail-dialog"
        >
          {inspectedDay ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 tabular-nums">
                  <CalendarDaysIcon
                    strokeWidth={1.5}
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    {formatDateId(inspectedDay.isoDate, {
                      includeWeekday: true,
                    })}
                  </span>
                </DialogTitle>
                <DialogDescription className="tabular-nums">
                  Tarif efektif malam ini:{" "}
                  <strong
                    className={
                      inspectedDay.specialRate
                        ? "text-accent-terracotta"
                        : "text-foreground"
                    }
                  >
                    {formatRupiah(inspectedDay.effectiveRate.price)}
                  </strong>{" "}
                  ({inspectedDay.effectiveRate.label})
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4">
                {/* Ringkasan Pemesanan Aktif */}
                {inspectedDay.bookings.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {inspectedDay.bookings.map((dayBooking) => (
                      <div
                        key={dayBooking.id}
                        className="flex flex-col gap-3 rounded-lg border border-border bg-secondary/35 p-4"
                        data-testid="calendar-booking-summary"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground tabular-nums">
                              {dayBooking.booking_code}
                            </span>
                            {dayBooking.room_unit_label_snapshot ? (
                              <Badge variant="outline" className="tabular-nums">
                                {dayBooking.room_unit_label_snapshot}
                              </Badge>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <BookingStatusBadge status={dayBooking.status} />
                            <PaymentSummaryBadgeTag
                              badge={dayBooking.payment_summary.payment_badge}
                            />
                          </div>
                        </div>

                        <Separator />

                        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground">
                              Nama Tamu
                            </span>
                            <span className="font-semibold text-foreground">
                              {dayBooking.guest_name}
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground">
                              WhatsApp
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                              <PhoneIcon
                                strokeWidth={1.5}
                                className="size-3 text-muted-foreground"
                              />
                              {formatWhatsappDisplay(dayBooking.guest_whatsapp)}
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground">
                              Jadwal Menginap
                            </span>
                            <span className="font-medium text-foreground tabular-nums">
                              {formatDateRangeId(
                                dayBooking.check_in,
                                dayBooking.check_out
                              )}{" "}
                              ({dayBooking.nights_count} malam)
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground">
                              Jumlah Tamu
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                              <UsersIcon
                                strokeWidth={1.5}
                                className="size-3 text-muted-foreground"
                              />
                              {dayBooking.guest_count} orang
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground">
                              Total Biaya
                            </span>
                            <span className="font-semibold text-foreground tabular-nums">
                              {formatRupiah(dayBooking.total_amount)}
                            </span>
                          </div>

                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground">
                              Terbayar Terverifikasi
                            </span>
                            <span className="font-medium text-foreground tabular-nums">
                              {formatRupiah(
                                dayBooking.payment_summary.net_paid_amount
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <Button
                            variant="default"
                            size="sm"
                            render={
                              <Link href={`/admin/pemesanan/${dayBooking.id}`} />
                            }
                            nativeButton={false}
                            data-testid="calendar-booking-detail-link"
                          >
                            Buka Detail Pemesanan
                            <ArrowRightIcon
                              data-icon="inline-end"
                              strokeWidth={1.5}
                            />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Ringkasan Blokir Tanggal */}
                {inspectedDay.blockedDates.length > 0 ? (
                  <div className="flex flex-col gap-2 rounded-lg border border-status-neutral-border bg-status-neutral p-4 text-xs text-status-neutral-foreground">
                    <span className="font-semibold">
                      Tanggal Ini Sedang Diblokir
                    </span>
                    {inspectedDay.blockedDates.map((bd) => {
                      const lastNight = getBlockedInclusiveLastNight(
                        bd.start_date,
                        bd.end_date
                      );
                      return (
                        <div key={bd.id} className="flex flex-col gap-0.5">
                          <span className="font-medium text-foreground">
                            {bd.reason}
                          </span>
                          <span className="tabular-nums">
                            Rentang:{" "}
                            {bd.nights_count === 1
                              ? formatDateId(bd.start_date, {
                                  shortMonth: true,
                                })
                              : `${formatDateId(bd.start_date, { shortMonth: true })} – ${formatDateId(lastNight, { shortMonth: true })}`}{" "}
                            ({bd.nights_count} malam, buka kembali{" "}
                            {formatDateId(bd.end_date, { shortMonth: true })})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {/* Info Check-out Tamu Sebelumnya */}
                {inspectedDay.checkingOutBooking ? (
                  <p className="rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                    Catatan: Tamu{" "}
                    <strong className="text-foreground">
                      {inspectedDay.checkingOutBooking.guest_name}
                    </strong>{" "}
                    ({inspectedDay.checkingOutBooking.booking_code}) dijadwalkan
                    check-out pada pagi hari tanggal ini (pukul{" "}
                    <span className="tabular-nums">
                      {data.villa.check_out_time}
                    </span>{" "}
                    {getIndonesianTimeZoneAbbr(data.villa.timezone)}).
                  </p>
                ) : null}

                {/* Info Tarif Khusus */}
                {inspectedDay.specialRate ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-accent-terracotta/30 bg-accent-terracotta/10 px-4 py-3 text-xs">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold text-accent-terracotta">
                        Tarif Khusus Aktif: {inspectedDay.specialRate.label}
                      </span>
                      <span className="font-medium text-foreground tabular-nums">
                        {formatRupiah(inspectedDay.specialRate.nightly_price)} /
                        malam
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <DialogFooter showCloseButton>
                {!inspectedDay.booking ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const targetIso = inspectedDay.isoDate;
                      setInspectedDay(null);
                      openNewBlockDialog(targetIso);
                    }}
                  >
                    <BanIcon data-icon="inline-start" strokeWidth={1.5} />
                    Blokir Tanggal Ini
                  </Button>
                ) : null}

                <Button
                  type="button"
                  variant={inspectedDay.booking ? "outline" : "default"}
                  onClick={() => {
                    const targetIso = inspectedDay.isoDate;
                    const existingSpecial = inspectedDay.specialRate;
                    setInspectedDay(null);
                    openNewSpecialRateDialog(targetIso, existingSpecial);
                  }}
                >
                  <TagIcon data-icon="inline-start" strokeWidth={1.5} />
                  {inspectedDay.specialRate
                    ? "Ubah Tarif Khusus"
                    : "Atur Tarif Khusus"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah Blokir Tanggal (lazy-loaded saat dibuka) */}
      {blockDialogState.key > 0 ? (
        <LazyBlockedDateDialog
          key={`block-dialog-${blockDialogState.key}`}
          open={blockDialogState.open}
          onOpenChange={(open) =>
            setBlockDialogState((prev) => ({ ...prev, open }))
          }
          initialStartDate={blockDialogState.startDate}
          initialEndDate={blockDialogState.endDate}
          rooms={data.rooms}
          initialRoomId={selectedRoom?.id ?? null}
          initialRoomUnitId={effectiveUnitId === "all" ? null : effectiveUnitId}
        />
      ) : null}

      {/* Dialog Tambah / Ubah Tarif Khusus (lazy-loaded saat dibuka) */}
      {specialRateDialogState.key > 0 ? (
        <LazySpecialRateDialog
          key={`special-rate-dialog-${specialRateDialogState.key}`}
          open={specialRateDialogState.open}
          onOpenChange={(open) =>
            setSpecialRateDialogState((prev) => ({ ...prev, open }))
          }
          initialStartDate={specialRateDialogState.startDate}
          initialEndDate={specialRateDialogState.endDate}
          initialPrice={specialRateDialogState.price}
          initialLabel={specialRateDialogState.label}
          initialRoomId={specialRateDialogState.roomId ?? null}
          rooms={data.rooms}
          editingExisting={specialRateDialogState.editingExisting}
          weekdayPrice={activeWeekdayPrice}
          weekendPrice={activeWeekendPrice}
        />
      ) : null}
    </div>
  );
}
