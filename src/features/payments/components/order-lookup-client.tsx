"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  InfoIcon,
  MapPinIcon,
  MessageCircleIcon,
  RefreshCwIcon,
  SearchCheckIcon,
  SearchIcon,
} from "lucide-react";
import {
  BookingStatusBadge,
  PaymentSummaryBadgeTag,
} from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import {
  formatDateId,
  formatRupiah,
  getIndonesianTimeZoneAbbr,
} from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";
import { sanitizeExternalUrl } from "@/features/villa/villa-utils";
import {
  buildGuestNewBookingWhatsAppUrl,
  buildGuestProofUploadedWhatsAppUrl,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";
import { CopyButton } from "@/features/booking/components/copy-button";
import { HoldCountdown } from "@/features/booking/components/hold-countdown";
import { lookupGuestBookingAction } from "@/features/booking/lookup-actions";
import { OrderProgressTimeline } from "@/features/payments/components/order-progress-timeline";
import { PaymentHistoryCard } from "@/features/payments/components/payment-history-card";
import { PaymentProofUploadForm } from "@/features/payments/components/payment-proof-upload-form";
import type {
  GuestOrderDetail,
  UploadGuestProofResult,
} from "@/features/payments/types";

interface OrderLookupClientProps {
  initialBookingCode: string;
  siteUrl: string;
}

export function OrderLookupClient({
  initialBookingCode,
  siteUrl,
}: OrderLookupClientProps) {
  const [bookingCodeInput, setBookingCodeInput] = useState(initialBookingCode);
  const [whatsappInput, setWhatsappInput] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [order, setOrder] = useState<GuestOrderDetail | null>(null);
  const [verifiedCredentials, setVerifiedCredentials] = useState<{
    bookingCode: string;
    whatsapp: string;
  } | null>(null);
  const [showAllNights, setShowAllNights] = useState(false);

  async function handleLookupSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSearching) {
      return;
    }

    setLookupError(null);
    setFieldErrors({});
    setIsSearching(true);

    try {
      const result = await lookupGuestBookingAction({
        bookingCode: bookingCodeInput,
        whatsapp: whatsappInput,
      });

      if (!result.ok) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        setLookupError(result.message);
        return;
      }

      setOrder(result.data);
      setVerifiedCredentials({
        bookingCode: result.data.booking_code,
        whatsapp: result.data.guest_whatsapp,
      });
      setShowAllNights(false);
    } finally {
      setIsSearching(false);
    }
  }

  async function handleRefreshOrder() {
    if (!verifiedCredentials || isRefreshing) {
      return;
    }

    setIsRefreshing(true);
    try {
      const result = await lookupGuestBookingAction(verifiedCredentials);
      if (result.ok) {
        setOrder(result.data);
      }
    } finally {
      setIsRefreshing(false);
    }
  }

  function handleUploadSuccess(result: UploadGuestProofResult) {
    setOrder(result.order);
  }

  function handleResetSearch() {
    setOrder(null);
    setVerifiedCredentials(null);
    setLookupError(null);
    setFieldErrors({});
  }

  // State 1: Belum verifikasi — Kartu tunggal terpusat yang tenang
  if (!order || !verifiedCredentials) {
    const codeError = fieldErrors.bookingCode?.[0];
    const waError = fieldErrors.whatsapp?.[0];

    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6">
        <Card className="rounded-2xl">
          <CardHeader className="border-b border-border">
            <CardTitle as="h2" className="flex items-center gap-2">
              <SearchCheckIcon
                strokeWidth={1.5}
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <span>Verifikasi Pesanan Anda</span>
            </CardTitle>
            <CardDescription>
              Masukkan Kode Booking dan Nomor WhatsApp yang digunakan saat
              memesan untuk melihat status serta mengunggah bukti transfer.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form
              onSubmit={handleLookupSubmit}
              noValidate
              className="flex flex-col gap-5"
            >
              {lookupError ? (
                <Alert variant="destructive" data-testid="lookup-error">
                  <AlertCircleIcon strokeWidth={1.5} />
                  <AlertTitle>Pencarian Pesanan</AlertTitle>
                  <AlertDescription>{lookupError}</AlertDescription>
                </Alert>
              ) : null}

              <FieldGroup>
                <Field
                  data-invalid={Boolean(codeError) || undefined}
                  data-disabled={isSearching || undefined}
                >
                  <FieldLabel htmlFor="lookup-booking-code">
                    Kode Booking <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    id="lookup-booking-code"
                    name="bookingCode"
                    type="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    placeholder="Contoh: VPR-2611-ABCD"
                    maxLength={32}
                    required
                    disabled={isSearching}
                    aria-invalid={Boolean(codeError) || undefined}
                    className="font-medium tracking-wide uppercase tabular-nums placeholder:normal-case placeholder:tracking-normal"
                    value={bookingCodeInput}
                    onChange={(event) => {
                      setBookingCodeInput(event.target.value.toUpperCase());
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.bookingCode;
                        return next;
                      });
                    }}
                  />
                  {codeError ? (
                    <FieldError>{codeError}</FieldError>
                  ) : (
                    <FieldDescription>
                      Kode booking tertera pada struk setelah pengajuan
                      pemesanan.
                    </FieldDescription>
                  )}
                </Field>

                <Field
                  data-invalid={Boolean(waError) || undefined}
                  data-disabled={isSearching || undefined}
                >
                  <FieldLabel htmlFor="lookup-whatsapp">
                    Nomor WhatsApp <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    id="lookup-whatsapp"
                    name="whatsapp"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="Contoh: 081234567890"
                    required
                    disabled={isSearching}
                    aria-invalid={Boolean(waError) || undefined}
                    value={whatsappInput}
                    onChange={(event) => {
                      setWhatsappInput(event.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.whatsapp;
                        return next;
                      });
                    }}
                  />
                  {waError ? (
                    <FieldError>{waError}</FieldError>
                  ) : (
                    <FieldDescription>
                      Gunakan nomor WhatsApp yang sama saat mengisi formulir
                      pemesanan (format 08..., +628..., atau 628...).
                    </FieldDescription>
                  )}
                </Field>
              </FieldGroup>

              <Button
                type="submit"
                size="lg"
                className="w-full rounded-full"
                disabled={isSearching}
                data-testid="lookup-submit"
              >
                {isSearching ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Memeriksa Pesanan...
                  </>
                ) : (
                  <>
                    <SearchIcon data-icon="inline-start" strokeWidth={1.5} />
                    Lihat Status Pesanan
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Belum memiliki jadwal pemesanan?{" "}
          <Link
            href="/booking"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            Cek ketersediaan &amp; ajukan pemesanan di sini
          </Link>
          .
        </p>
      </div>
    );
  }

  // State 2: Pesanan terverifikasi — Tampilan lengkap status, timeline, pembayaran & WA
  const latestPendingProof = order.payments.find(
    (p) =>
      p.status === "pending_verification" &&
      (p.payment_type === "dp" || p.payment_type === "pelunasan")
  );

  const confirmBookingWaUrl = (() => {
    try {
      return buildGuestNewBookingWhatsAppUrl({
        adminWhatsapp: order.villa.whatsapp_number,
        bookingCode: order.booking_code,
        guestName: order.guest_name,
        roomName: order.room_name_snapshot,
        roomUnitLabel: order.room_unit_label_snapshot,
        checkIn: order.check_in,
        checkOut: order.check_out,
        nightsCount: order.nights_count,
        guestCount: order.guest_count,
        totalAmount: order.total_amount,
        dpAmount: order.dp_amount,
        siteUrl,
        villaName: order.villa.name,
      });
    } catch {
      return null;
    }
  })();

  const proofUploadedWaUrl = (() => {
    if (!latestPendingProof) {
      return null;
    }
    const paymentType =
      latestPendingProof.payment_type === "pelunasan" ? "pelunasan" : "dp";
    try {
      return buildGuestProofUploadedWhatsAppUrl({
        adminWhatsapp: order.villa.whatsapp_number,
        bookingCode: order.booking_code,
        guestName: order.guest_name,
        paymentType,
        amount: latestPendingProof.amount,
        villaName: order.villa.name,
      });
    } catch {
      return null;
    }
  })();

  const generalAdminWaUrl = (() => {
    try {
      return buildWhatsAppUrl(
        order.villa.whatsapp_number,
        `Halo Admin ${order.villa.name}, saya ingin menanyakan pesanan saya dengan Kode Booking ${order.booking_code} atas nama ${order.guest_name}.`
      );
    } catch {
      return null;
    }
  })();

  const isLongStay = order.price_breakdown.length > 7;
  const visibleNights =
    !isLongStay || showAllNights
      ? order.price_breakdown
      : order.price_breakdown.slice(0, 5);

  return (
    <div data-testid="order-detail-view" className="flex flex-col gap-6">
      {/* Header Status, Kode Booking & Timeline 4 Tahap */}
      <Card className="rounded-2xl">
        <CardHeader className="gap-4 border-b border-border sm:flex sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <BookingStatusBadge status={order.status} />
              <PaymentSummaryBadgeTag badge={order.payment_summary.payment_badge} />
              {order.payment_summary.needs_refund ? (
                <Badge variant="danger">Perlu Refund</Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h2
                data-testid="order-booking-code"
                className="font-sans text-2xl font-semibold tracking-wide text-foreground tabular-nums"
              >
                {order.booking_code}
              </h2>
              <CopyButton value={order.booking_code} label="Salin" size="xs" />
            </div>

            <p className="text-sm text-muted-foreground">
              Atas nama{" "}
              <strong className="font-medium text-foreground">
                {order.guest_name}
              </strong>{" "}
              &bull;{" "}
              <span className="tabular-nums">
                {formatWhatsappDisplay(order.guest_whatsapp)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={isRefreshing}
              onClick={handleRefreshOrder}
            >
              <RefreshCwIcon
                data-icon="inline-start"
                strokeWidth={1.5}
                className={isRefreshing ? "animate-spin" : undefined}
              />
              {isRefreshing ? "Menyegarkan..." : "Segarkan Status"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={handleResetSearch}
            >
              Cari Pesanan Lain
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <OrderProgressTimeline
            status={order.status}
            hasAnyProofUploaded={order.proof_upload_count > 0}
          />

          {/* Banner Hold Countdown untuk awaiting_payment */}
          {order.status === "awaiting_payment" && order.hold_expires_at ? (
            <HoldCountdown
              holdExpiresAt={order.hold_expires_at}
              serverNow={order.server_now}
              timeZone={order.villa.timezone}
            />
          ) : null}

          {/* Banner Menunggu Konfirmasi */}
          {order.status === "awaiting_confirmation" ? (
            <Alert
              data-testid="awaiting-confirmation-banner"
              className="border-status-info-border bg-status-info text-status-info-foreground"
            >
              <ClockIcon strokeWidth={1.5} />
              <AlertTitle>Bukti Pembayaran Sedang Diverifikasi</AlertTitle>
              <AlertDescription className="text-status-info-foreground/90">
                Terima kasih telah mengunggah bukti transfer. Batas waktu
                penahanan jadwal dijeda otomatis selama pengelola memeriksa
                mutasi pembayaran Anda.
              </AlertDescription>
            </Alert>
          ) : null}

          {/* Banner Dibatalkan */}
          {order.status === "cancelled" ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Pesanan Dibatalkan</AlertTitle>
              <AlertDescription className="flex flex-col gap-3">
                <p>
                  {order.cancellation_reason
                    ? `Alasan: ${order.cancellation_reason}`
                    : "Pesanan ini telah dibatalkan dan jadwal tanggal sudah dibuka kembali."}
                </p>
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    render={<Link href="/booking" />}
                    nativeButton={false}
                  >
                    Ajukan Pemesanan Baru
                    <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : null}

          {/* Banner Kedaluwarsa */}
          {order.status === "expired" ? (
            <Alert variant="warning">
              <InfoIcon strokeWidth={1.5} />
              <AlertTitle>Batas Waktu Pembayaran Berakhir</AlertTitle>
              <AlertDescription className="flex flex-col gap-3">
                <p>
                  Pesanan ini kedaluwarsa karena melewati batas waktu pembayaran
                  DP tanpa unggahan bukti transfer. Tanggal telah dibuka kembali
                  pada kalender.
                </p>
                <div>
                  <Button
                    size="sm"
                    className="rounded-full"
                    render={<Link href="/booking" />}
                    nativeButton={false}
                  >
                    Cek Ketersediaan &amp; Pesan Ulang
                    <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {/* Grid 2 Kolom (7:5) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Kiri (7 kolom): Rekening & Unggah Bukti + Riwayat Pembayaran */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          <PaymentProofUploadForm
            key={order.booking_code}
            order={order}
            verifiedWhatsapp={verifiedCredentials.whatsapp}
            onUploadSuccess={handleUploadSuccess}
          />

          <PaymentHistoryCard
            payments={order.payments}
            timeZone={order.villa.timezone}
          />
        </div>

        {/* Kanan (5 kolom): Rincian Menginap, Rincian Biaya & Tombol WhatsApp */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <Card className="rounded-2xl">
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2">
                <CalendarIcon
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <span>Rincian Menginap &amp; Biaya</span>
              </CardTitle>
              <CardDescription>{order.villa.name}</CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4 text-sm">
              <dl className="flex flex-col gap-2">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Tipe Kamar</dt>
                  <dd className="text-right font-semibold text-primary">
                    {order.room_name_snapshot}
                  </dd>
                </div>
                {order.room_unit_label_snapshot ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Nomor Kamar</dt>
                    <dd className="text-right font-medium text-foreground tabular-nums">
                      {order.room_unit_label_snapshot}
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Check-in</dt>
                  <dd className="text-right font-medium text-foreground tabular-nums">
                    {formatDateId(order.check_in, {
                      includeWeekday: true,
                      shortMonth: true,
                    })}{" "}
                    ({order.villa.check_in_time}{" "}
                    {getIndonesianTimeZoneAbbr(order.villa.timezone)})
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Check-out</dt>
                  <dd className="text-right font-medium text-foreground tabular-nums">
                    {formatDateId(order.check_out, {
                      includeWeekday: true,
                      shortMonth: true,
                    })}{" "}
                    ({order.villa.check_out_time}{" "}
                    {getIndonesianTimeZoneAbbr(order.villa.timezone)})
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Durasi &amp; Tamu</dt>
                  <dd className="text-right font-medium text-foreground tabular-nums">
                    {order.nights_count} malam &bull; {order.guest_count} orang
                  </dd>
                </div>
                {order.guest_email ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="truncate text-right font-medium text-foreground">
                      {order.guest_email}
                    </dd>
                  </div>
                ) : null}
                {order.special_requests ? (
                  <div className="flex flex-col gap-1 pt-1">
                    <dt className="text-muted-foreground">Permintaan Khusus</dt>
                    <dd className="rounded-md border border-border bg-secondary/45 px-3 py-2 text-xs leading-relaxed text-foreground">
                      {order.special_requests}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {order.price_breakdown.length > 0 ? (
                <>
                  <Separator />
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">
                        Tarif per Malam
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
                              <ChevronUpIcon
                                data-icon="inline-end"
                                strokeWidth={1.5}
                              />
                            </>
                          ) : (
                            <>
                              Lihat semua ({order.price_breakdown.length})
                              <ChevronDownIcon
                                data-icon="inline-end"
                                strokeWidth={1.5}
                              />
                            </>
                          )}
                        </Button>
                      ) : null}
                    </div>

                    <ul className="flex flex-col gap-1.5">
                      {visibleNights.map((night) => (
                        <li
                          key={night.date}
                          className="flex items-start justify-between gap-3 text-xs"
                        >
                          <span className="text-muted-foreground">
                            <span className="text-foreground tabular-nums">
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
                  </div>
                </>
              ) : null}

              <Separator />

              {/* Ringkasan Keuangan Lengkap */}
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-muted-foreground">
                    Subtotal ({order.nights_count} malam)
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatRupiah(order.subtotal_amount)}
                  </span>
                </div>

                {order.discount_amount > 0 ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-muted-foreground">
                      Diskon
                      {order.discount_reason
                        ? ` (${order.discount_reason})`
                        : ""}
                    </span>
                    <span className="font-medium text-status-confirmed-foreground tabular-nums">
                      -{formatRupiah(order.discount_amount)}
                    </span>
                  </div>
                ) : null}

                {order.extra_charge_amount > 0 ? (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-muted-foreground">
                      Biaya Tambahan
                      {order.extra_charge_note
                        ? ` (${order.extra_charge_note})`
                        : ""}
                    </span>
                    <span className="font-medium text-foreground tabular-nums">
                      +{formatRupiah(order.extra_charge_amount)}
                    </span>
                  </div>
                ) : null}

                <Separator />

                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-foreground">
                    Total Biaya
                  </span>
                  <span
                    data-testid="order-total-amount"
                    className="text-base font-semibold text-foreground tabular-nums"
                  >
                    {formatRupiah(order.total_amount)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="text-muted-foreground">
                    Minimal DP ({order.dp_percentage_snapshot}%)
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatRupiah(order.dp_amount)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-muted-foreground">
                    Sudah Dibayar (Terverifikasi)
                  </span>
                  <span
                    data-testid="order-net-paid"
                    className="font-medium text-status-confirmed-foreground tabular-nums"
                  >
                    {formatRupiah(order.payment_summary.net_paid_amount)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-3 rounded-md border border-border bg-secondary px-3 py-2.5">
                  <span className="font-medium text-foreground">
                    Sisa Tagihan
                  </span>
                  <span
                    data-testid="order-remaining-amount"
                    className="text-base font-semibold text-primary tabular-nums"
                  >
                    {formatRupiah(order.payment_summary.remaining_amount)}
                  </span>
                </div>

                {order.payment_summary.overpaid_amount > 0 ? (
                  <div className="flex items-baseline justify-between gap-3 rounded-md border border-status-danger-border bg-status-danger px-3 py-2 text-xs text-status-danger-foreground">
                    <span>Kelebihan Bayar (Perlu Refund)</span>
                    <span className="font-semibold tabular-nums">
                      {formatRupiah(order.payment_summary.overpaid_amount)}
                    </span>
                  </div>
                ) : null}
              </div>

              <Separator />

              {/* Tombol Click-to-WhatsApp Kontekstual */}
              <div className="flex flex-col gap-2.5">
                {proofUploadedWaUrl ? (
                  <Button
                    size="lg"
                    className="w-full rounded-full"
                    render={
                      <a
                        href={proofUploadedWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="wa-proof-uploaded-link"
                      />
                    }
                    nativeButton={false}
                  >
                    <MessageCircleIcon
                      data-icon="inline-start"
                      strokeWidth={1.5}
                    />
                    Kabari Admin (Sudah Upload Bukti)
                  </Button>
                ) : null}

                {confirmBookingWaUrl ? (
                  <Button
                    variant={proofUploadedWaUrl ? "outline" : "default"}
                    size="lg"
                    className="w-full rounded-full"
                    render={
                      <a
                        href={confirmBookingWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="wa-booking-confirm-link"
                      />
                    }
                    nativeButton={false}
                  >
                    <MessageCircleIcon
                      data-icon="inline-start"
                      strokeWidth={1.5}
                    />
                    Konfirmasi Booking via WhatsApp
                  </Button>
                ) : generalAdminWaUrl ? (
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full rounded-full"
                    render={
                      <a
                        href={generalAdminWaUrl}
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
                    Hubungi Pengelola via WhatsApp
                  </Button>
                ) : null}
              </div>

              {/* Lokasi Villa */}
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/40 p-3.5 text-xs leading-relaxed text-muted-foreground">
                <MapPinIcon
                  strokeWidth={1.5}
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <span className="font-medium text-foreground">
                    Lokasi {order.villa.name}
                  </span>
                  <span>{order.villa.address}</span>
                  {sanitizeExternalUrl(order.villa.maps_url) ? (
                    <a
                      href={sanitizeExternalUrl(order.villa.maps_url) ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
                    >
                      Buka di Google Maps
                    </a>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
