"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  UsersIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { formatDateId, formatRupiah } from "@/lib/format";
import type { BookingPricingResult } from "@/lib/pricing";
import type {
  PublicVillaBookingSettings,
  VillaCoverPhoto,
} from "@/features/availability/types";
import type { PublicVillaRoom } from "@/features/villa/types";
import { formatWeekendNightsLabel } from "@/features/availability/calendar-utils";

interface BookingPricingSummaryProps {
  settings: PublicVillaBookingSettings;
  selectedRoom?: PublicVillaRoom | null;
  coverPhoto: VillaCoverPhoto | null;
  checkIn: string | null;
  checkOut: string | null;
  guestCount: number;
  pricing: BookingPricingResult | null;
  formId: string;
  isSubmitting: boolean;
}

export function BookingPricingSummary({
  settings,
  selectedRoom = null,
  coverPhoto,
  checkIn,
  checkOut,
  guestCount,
  pricing,
  formId,
  isSubmitting,
}: BookingPricingSummaryProps) {
  const [showAllNights, setShowAllNights] = useState(false);

  const groupedSummary = useMemo(() => {
    if (!pricing) {
      return null;
    }

    let weekdayCount = 0;
    let weekdayTotal = 0;
    let weekendCount = 0;
    let weekendTotal = 0;
    const specialItems = pricing.price_breakdown.filter(
      (item) => item.rate_type === "special"
    );

    for (const item of pricing.price_breakdown) {
      if (item.rate_type === "weekday") {
        weekdayCount += 1;
        weekdayTotal += item.price;
      } else if (item.rate_type === "weekend") {
        weekendCount += 1;
        weekendTotal += item.price;
      }
    }

    return {
      weekdayCount,
      weekdayTotal,
      weekendCount,
      weekendTotal,
      specialItems,
    };
  }, [pricing]);

  const isLongStay = (pricing?.nights_count ?? 0) > 7;
  const remainingAtCheckIn = pricing
    ? Math.max(0, pricing.total_amount - pricing.dp_amount)
    : 0;

  const activeWeekdayPrice =
    selectedRoom?.weekday_price ?? settings.weekday_price;
  const activeWeekendPrice =
    selectedRoom?.weekend_price ?? settings.weekend_price;
  const isFlatRoomRate = activeWeekdayPrice === activeWeekendPrice;

  return (
    <Card className="rounded-2xl lg:sticky lg:top-24">
      <CardHeader className="border-b border-border">
        {coverPhoto ? (
          <div className="relative mb-3 aspect-video w-full overflow-hidden rounded-xl border border-border bg-secondary">
            <Image
              src={coverPhoto.public_url}
              alt={coverPhoto.alt_text}
              fill
              priority
              sizes="(min-width: 1024px) 380px, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}
        <CardTitle as="h2" data-testid="summary-room-name">
          {selectedRoom ? selectedRoom.name : settings.name}
        </CardTitle>
        <CardDescription className="tabular-nums">
          {selectedRoom
            ? `${settings.name} • ${selectedRoom.unit_count > 0 ? `${selectedRoom.unit_count} Unit • ` : ""}${selectedRoom.bed_type} • Maks. ${selectedRoom.max_guests} Tamu`
            : `${settings.bedrooms} Unit Kamar • ${settings.bathrooms} Kamar Mandi • Maks. ${settings.max_guests} Tamu`}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 max-lg:pb-(--card-spacing)">
        {/* Ringkasan Jadwal & Tamu */}
        <div className="-mx-(--card-spacing) -mt-(--card-spacing) flex flex-col gap-2.5 border-b border-border bg-secondary/45 px-(--card-spacing) py-3.5 text-sm">
          <div className="flex items-start justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <CalendarIcon strokeWidth={1.5} className="size-4 shrink-0" />
              Jadwal
            </span>
            <span className="text-right font-medium text-foreground tabular-nums">
              {checkIn && checkOut
                ? `${formatDateId(checkIn, { shortMonth: true })} – ${formatDateId(checkOut, { shortMonth: true })}`
                : checkIn
                  ? `${formatDateId(checkIn, { shortMonth: true })} – pilih check-out`
                  : "Belum dipilih"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <UsersIcon strokeWidth={1.5} className="size-4 shrink-0" />
              Jumlah Tamu
            </span>
            <span className="font-medium text-foreground tabular-nums">
              {guestCount} orang
            </span>
          </div>

          {pricing ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Lama Menginap</span>
              <span className="font-medium text-foreground tabular-nums">
                {pricing.nights_count} malam
              </span>
            </div>
          ) : null}
        </div>

        {/* Rincian Biaya */}
        {pricing ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">
                Rincian Harga per Malam
              </h3>
              {isLongStay ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setShowAllNights((prev) => !prev)}
                >
                  {showAllNights ? (
                    <>
                      Ringkas
                      <ChevronUpIcon data-icon="inline-end" strokeWidth={1.5} />
                    </>
                  ) : (
                    <>
                      Lihat semua ({pricing.nights_count})
                      <ChevronDownIcon
                        data-icon="inline-end"
                        strokeWidth={1.5}
                      />
                    </>
                  )}
                </Button>
              ) : null}
            </div>

            {!isLongStay || showAllNights ? (
              <ul className="flex flex-col gap-2 text-sm">
                {pricing.price_breakdown.map((night) => (
                  <li
                    key={night.date}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium text-foreground tabular-nums">
                        {formatDateId(night.date, {
                          includeWeekday: true,
                          shortMonth: true,
                        })}
                      </span>
                      <span
                        className={
                          night.rate_type === "special"
                            ? "inline-flex items-center gap-1.5 text-xs font-medium text-accent-terracotta"
                            : "text-xs text-muted-foreground"
                        }
                      >
                        {night.rate_type === "special" ? (
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-accent-terracotta"
                          />
                        ) : null}
                        <span className="truncate">{night.label}</span>
                      </span>
                    </div>
                    <span className="shrink-0 font-medium text-foreground tabular-nums">
                      {formatRupiah(night.price)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : groupedSummary ? (
              <ul className="flex flex-col gap-2 text-sm">
                {groupedSummary.weekdayCount > 0 ? (
                  <li className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground tabular-nums">
                      {groupedSummary.weekdayCount} malam &times; Tarif Hari
                      Biasa
                    </span>
                    <span className="font-medium text-foreground tabular-nums">
                      {formatRupiah(groupedSummary.weekdayTotal)}
                    </span>
                  </li>
                ) : null}

                {groupedSummary.weekendCount > 0 ? (
                  <li className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground tabular-nums">
                      {groupedSummary.weekendCount} malam &times; Tarif Akhir
                      Pekan
                    </span>
                    <span className="font-medium text-foreground tabular-nums">
                      {formatRupiah(groupedSummary.weekendTotal)}
                    </span>
                  </li>
                ) : null}

                {groupedSummary.specialItems.map((night) => (
                  <li
                    key={night.date}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="truncate text-accent-terracotta">
                      {formatDateId(night.date, { shortMonth: true })} &mdash;{" "}
                      {night.label}
                    </span>
                    <span className="shrink-0 font-medium text-foreground tabular-nums">
                      {formatRupiah(night.price)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            <Separator />

            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-foreground">
                Total Biaya ({pricing.nights_count} malam)
              </span>
              <span
                data-testid="summary-total-amount"
                className="text-lg font-semibold text-foreground tabular-nums"
              >
                {formatRupiah(pricing.total_amount)}
              </span>
            </div>

            <div className="-mx-(--card-spacing) flex flex-col gap-1.5 border-y border-border bg-secondary/55 px-(--card-spacing) py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-foreground">
                  Nominal DP Minimal ({pricing.dp_percentage_snapshot}%)
                </span>
                <span
                  data-testid="summary-dp-amount"
                  className="text-base font-semibold text-primary tabular-nums"
                >
                  {formatRupiah(pricing.dp_amount)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                <span>Sisa pelunasan saat check-in</span>
                <span className="tabular-nums">
                  {formatRupiah(remainingAtCheckIn)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 border-b border-border pb-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Pilih tanggal check-in dan check-out pada kalender untuk melihat
              rincian harga per malam, total biaya, dan nominal DP minimal.
            </p>
            <Separator />
            <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
              {isFlatRoomRate ? (
                <div className="flex items-baseline justify-between gap-3">
                  <span>Tarif Kamar (Setiap Malam)</span>
                  <span
                    data-testid="summary-room-rate"
                    className="shrink-0 whitespace-nowrap font-semibold text-foreground tabular-nums"
                  >
                    {formatRupiah(activeWeekdayPrice)}/malam
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <span>Tarif Hari Biasa</span>
                    <span
                      data-testid="summary-room-rate"
                      className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums"
                    >
                      {formatRupiah(activeWeekdayPrice)}/malam
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <span>
                      Tarif Akhir Pekan (
                      {formatWeekendNightsLabel(settings.weekend_nights)})
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                      {formatRupiah(activeWeekendPrice)}/malam
                    </span>
                  </div>
                </>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <span>DP Minimal</span>
                <span className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                  {settings.dp_percentage}% dari total malam
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Info Batas Waktu Hold */}
        <div className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
          <ClockIcon
            strokeWidth={1.5}
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p>
            Jadwal akan ditahan sementara selama{" "}
            <strong className="font-medium text-foreground tabular-nums">
              {settings.hold_hours} jam
            </strong>{" "}
            setelah pengajuan untuk pembayaran DP dan unggah bukti transfer.
          </p>
        </div>
      </CardContent>

      <CardFooter className="hidden flex-col items-stretch gap-2 rounded-b-2xl lg:flex">
        <Button
          type="submit"
          form={formId}
          size="lg"
          className="w-full rounded-full"
          disabled={isSubmitting || !pricing}
        >
          {isSubmitting ? (
            <>
              <Spinner data-icon="inline-start" />
              Memproses Pemesanan...
            </>
          ) : (
            <>
              Ajukan Pemesanan
              <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
            </>
          )}
        </Button>
        {!pricing ? (
          <p className="text-center text-xs text-muted-foreground">
            Lengkapi pilihan tanggal menginap terlebih dahulu.
          </p>
        ) : null}
      </CardFooter>
    </Card>
  );
}
