"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Building2Icon,
  CalendarIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  LandmarkIcon,
  MessageCircleIcon,
  UploadIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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
import { formatWhatsappDisplay } from "@/lib/phone";
import { buildGuestNewBookingWhatsAppUrl } from "@/lib/whatsapp";
import type { PublicVillaBookingSettings } from "@/features/availability/types";
import type { GuestBookingReceipt } from "@/features/booking/types";
import { CopyButton } from "@/features/booking/components/copy-button";
import { HoldCountdown } from "@/features/booking/components/hold-countdown";

interface BookingConfirmationViewProps {
  receipt: GuestBookingReceipt;
  settings: PublicVillaBookingSettings;
  siteUrl: string;
  onBackToCalendar: () => void;
}

export function BookingConfirmationView({
  receipt,
  settings,
  siteUrl,
  onBackToCalendar,
}: BookingConfirmationViewProps) {
  const [showAllNights, setShowAllNights] = useState(false);

  const remainingAtCheckIn = Math.max(
    0,
    receipt.total_amount - receipt.dp_amount
  );

  const isLongStay = receipt.price_breakdown.length > 7;

  const groupedBreakdown = useMemo(() => {
    let weekdayCount = 0;
    let weekdayTotal = 0;
    let weekendCount = 0;
    let weekendTotal = 0;
    const specialItems = receipt.price_breakdown.filter(
      (item) => item.rate_type === "special"
    );

    for (const item of receipt.price_breakdown) {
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
  }, [receipt.price_breakdown]);

  const copyableBankAccount = /^[\d\s-]+$/.test(settings.bank_account_number)
    ? settings.bank_account_number.replace(/[\s-]+/g, "")
    : settings.bank_account_number;

  const checkOrderHref = `/cek-pesanan?kode=${encodeURIComponent(
    receipt.booking_code
  )}`;

  const whatsappUrl = (() => {
    try {
      return buildGuestNewBookingWhatsAppUrl({
        adminWhatsapp: settings.whatsapp_number,
        bookingCode: receipt.booking_code,
        guestName: receipt.guest_name,
        roomName: receipt.room_name_snapshot,
        roomUnitLabel: receipt.room_unit_label_snapshot,
        checkIn: receipt.check_in,
        checkOut: receipt.check_out,
        nightsCount: receipt.nights_count,
        guestCount: receipt.guest_count,
        totalAmount: receipt.total_amount,
        dpAmount: receipt.dp_amount,
        siteUrl,
        villaName: settings.name,
      });
    } catch {
      return null;
    }
  })();

  return (
    <div
      data-testid="booking-confirmation-view"
      className="flex flex-col gap-6"
    >
      {/* Header Struk & Kode Booking */}
      <Card className="rounded-2xl">
        <CardHeader className="gap-4 sm:flex sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="pending">Menunggu Pembayaran</Badge>
            </div>
            <h2 className="type-section text-foreground">
              Pemesanan Berhasil Diajukan
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Simpan Kode Booking di bawah ini. Jadwal Anda telah ditahan
              sementara—silakan selesaikan transfer DP dan unggah bukti
              pembayaran sebelum batas waktu berakhir.
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2 rounded-xl border border-border bg-secondary/60 px-4 py-3 sm:min-w-60">
            <span className="text-xs font-medium text-muted-foreground">
              Kode Booking Anda
            </span>
            <div className="flex items-center justify-between gap-3">
              <span
                data-testid="receipt-booking-code"
                className="font-sans text-xl font-semibold tracking-wide text-foreground tabular-nums"
              >
                {receipt.booking_code}
              </span>
              <CopyButton
                value={receipt.booking_code}
                label="Salin"
                size="xs"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <HoldCountdown
            holdExpiresAt={receipt.hold_expires_at}
            serverNow={receipt.server_now}
            timeZone={settings.timezone}
          />
        </CardContent>
      </Card>

      {/* Grid 2 Kolom (7:5) — Instruksi Pembayaran & Struk Rincian */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Kiri (7 kolom): Rekening Tujuan + Langkah Selanjutnya + Aksi */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          <Card className="rounded-2xl">
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2">
                <LandmarkIcon
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <span>Instruksi Pembayaran DP</span>
              </CardTitle>
              <CardDescription>
                Transfer sesuai nominal DP minimal ke rekening resmi{" "}
                {settings.name}.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/45 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">
                      Bank Tujuan
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                      {settings.bank_name}
                    </span>
                  </div>
                  <Building2Icon
                    strokeWidth={1.5}
                    className="size-5 text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>

                <Separator />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">
                      Nomor Rekening
                    </span>
                    <span
                      data-testid="receipt-bank-account"
                      className="text-lg font-semibold tracking-wide text-foreground tabular-nums"
                    >
                      {settings.bank_account_number}
                    </span>
                  </div>
                  <CopyButton
                    value={copyableBankAccount}
                    label="Salin Rekening"
                  />
                </div>

                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    Atas Nama
                  </span>
                  <span className="text-sm font-medium text-foreground">
                    {settings.bank_account_holder}
                  </span>
                </div>

                <Separator />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">
                      Nominal DP Minimal ({receipt.dp_percentage_snapshot}%)
                    </span>
                    <span
                      data-testid="receipt-dp-amount"
                      className="text-lg font-semibold text-primary tabular-nums"
                    >
                      {formatRupiah(receipt.dp_amount)}
                    </span>
                  </div>
                  <CopyButton
                    value={String(receipt.dp_amount)}
                    label="Salin Nominal"
                  />
                </div>
              </div>

              {settings.payment_notes ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {settings.payment_notes}
                </p>
              ) : null}

              <Separator />

              <div className="flex flex-col gap-2.5">
                <p className="text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">
                  Langkah Selanjutnya
                </p>
                <ol className="flex flex-col gap-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2Icon
                      strokeWidth={1.5}
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      Transfer DP minimal{" "}
                      <strong className="font-medium text-foreground tabular-nums">
                        {formatRupiah(receipt.dp_amount)}
                      </strong>{" "}
                      dan cantumkan{" "}
                      <strong className="font-medium text-foreground">
                        {receipt.booking_code}
                      </strong>{" "}
                      pada berita transfer.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2Icon
                      strokeWidth={1.5}
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      Unggah bukti transfer di halaman{" "}
                      <strong className="font-medium text-foreground">
                        Cek Pesanan
                      </strong>{" "}
                      agar batas waktu hold dijeda selama pengelola memverifikasi
                      pembayaran Anda.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2Icon
                      strokeWidth={1.5}
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      Anda juga dapat menghubungi Admin via WhatsApp untuk
                      konfirmasi cepat.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row">
                <Button
                  size="lg"
                  className="flex-1 rounded-full"
                  render={<Link href={checkOrderHref} prefetch={false} />}
                  nativeButton={false}
                >
                  <UploadIcon data-icon="inline-start" strokeWidth={1.5} />
                  Unggah Bukti di Cek Pesanan
                  <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                </Button>

                {whatsappUrl ? (
                  <Button
                    variant="outline"
                    size="lg"
                    className="flex-1 rounded-full"
                    render={
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                    nativeButton={false}
                  >
                    <MessageCircleIcon
                      data-icon="inline-start"
                      strokeWidth={1.5}
                    />
                    Konfirmasi via WhatsApp
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={onBackToCalendar}
            >
              <ArrowLeftIcon data-icon="inline-start" strokeWidth={1.5} />
              Lihat Kalender Ketersediaan
            </Button>

            <Button
              variant="link"
              size="sm"
              render={<Link href="/" />}
              nativeButton={false}
            >
              Kembali ke Beranda
            </Button>
          </div>
        </div>

        {/* Kanan (5 kolom): Struk Ringkasan Pemesanan */}
        <Card className="rounded-2xl lg:col-span-5">
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon
                strokeWidth={1.5}
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <span>Ringkasan Pemesanan</span>
            </CardTitle>
            <CardDescription>{settings.name}</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4 text-sm">
            <dl className="flex flex-col gap-2">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Tipe Kamar</dt>
                <dd className="text-right font-semibold text-primary">
                  {receipt.room_name_snapshot}
                </dd>
              </div>
              {receipt.room_unit_label_snapshot ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Nomor Kamar</dt>
                  <dd className="text-right font-medium text-foreground tabular-nums">
                    {receipt.room_unit_label_snapshot}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Nama Tamu</dt>
                <dd className="text-right font-medium text-foreground">
                  {receipt.guest_name}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">WhatsApp</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {formatWhatsappDisplay(receipt.guest_whatsapp)}
                </dd>
              </div>
              {receipt.guest_email ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="truncate text-right font-medium text-foreground">
                    {receipt.guest_email}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Check-in</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {formatDateId(receipt.check_in, {
                    includeWeekday: true,
                    shortMonth: true,
                  })}{" "}
                  ({settings.check_in_time}{" "}
                  {getIndonesianTimeZoneAbbr(settings.timezone)})
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Check-out</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {formatDateId(receipt.check_out, {
                    includeWeekday: true,
                    shortMonth: true,
                  })}{" "}
                  ({settings.check_out_time}{" "}
                  {getIndonesianTimeZoneAbbr(settings.timezone)})
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Durasi &amp; Tamu</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {receipt.nights_count} malam &bull; {receipt.guest_count}{" "}
                  orang
                </dd>
              </div>
              {receipt.special_requests ? (
                <div className="flex flex-col gap-1 pt-1">
                  <dt className="text-muted-foreground">Permintaan Khusus</dt>
                  <dd className="rounded-md border border-border bg-secondary/45 px-3 py-2 text-xs leading-relaxed text-foreground">
                    {receipt.special_requests}
                  </dd>
                </div>
              ) : null}
            </dl>

            <Separator />

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">
                  Rincian Biaya ({receipt.nights_count} malam)
                </p>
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
                        Lihat semua ({receipt.price_breakdown.length})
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
                <ul className="flex flex-col gap-1.5">
                  {receipt.price_breakdown.map((night) => (
                    <li
                      key={night.date}
                      className="flex items-start justify-between gap-3 text-xs"
                    >
                      <span className="text-muted-foreground">
                        <span className="tabular-nums text-foreground">
                          {formatDateId(night.date, { shortMonth: true })}
                        </span>{" "}
                        &mdash;{" "}
                        <span
                          className={
                            night.rate_type === "special"
                              ? "font-medium text-accent-terracotta"
                              : undefined
                          }
                        >
                          {night.label}
                        </span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-medium text-foreground tabular-nums">
                        {formatRupiah(night.price)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="flex flex-col gap-1.5 text-xs">
                  {groupedBreakdown.weekdayCount > 0 ? (
                    <li className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground tabular-nums">
                        {groupedBreakdown.weekdayCount} malam &times; Tarif Hari
                        Biasa
                      </span>
                      <span className="shrink-0 font-medium text-foreground tabular-nums">
                        {formatRupiah(groupedBreakdown.weekdayTotal)}
                      </span>
                    </li>
                  ) : null}
                  {groupedBreakdown.weekendCount > 0 ? (
                    <li className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground tabular-nums">
                        {groupedBreakdown.weekendCount} malam &times; Tarif
                        Akhir Pekan
                      </span>
                      <span className="shrink-0 font-medium text-foreground tabular-nums">
                        {formatRupiah(groupedBreakdown.weekendTotal)}
                      </span>
                    </li>
                  ) : null}
                  {groupedBreakdown.specialItems.map((night) => (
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
              )}
            </div>

            <Separator />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-foreground">Total Biaya</span>
                <span
                  data-testid="receipt-total-amount"
                  className="text-base font-semibold text-foreground tabular-nums"
                >
                  {formatRupiah(receipt.total_amount)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-muted-foreground">
                  Minimal DP ({receipt.dp_percentage_snapshot}%)
                </span>
                <span className="font-semibold text-primary tabular-nums">
                  {formatRupiah(receipt.dp_amount)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                <span>Sisa pelunasan saat check-in</span>
                <span className="tabular-nums">
                  {formatRupiah(remainingAtCheckIn)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
