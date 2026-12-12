import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  CalendarDaysIcon,
  MailIcon,
  PhoneIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import {
  BookingStatusBadge,
  PaymentSummaryBadgeTag,
} from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getAdminBookingDetail } from "@/features/booking/admin-queries";
import { AdminAdjustmentsCard } from "@/features/booking/components/admin-adjustments-card";
import { AdminBookingPaymentsCard } from "@/features/booking/components/admin-booking-payments-card";
import { AdminBookingStatusActions } from "@/features/booking/components/admin-booking-status-actions";
import { AdminNotesCard } from "@/features/booking/components/admin-notes-card";
import { AdminRescheduleDialog } from "@/features/booking/components/admin-reschedule-dialog";
import { AdminWhatsAppPresetsCard } from "@/features/booking/components/admin-whatsapp-presets-card";
import { CopyButton } from "@/features/booking/components/copy-button";
import { HoldCountdown } from "@/features/booking/components/hold-countdown";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateId,
  formatDateRangeId,
  formatDateTimeWib,
  formatRupiah,
  getIndonesianTimeZoneAbbr,
} from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";

export const metadata: Metadata = {
  title: "Detail Pemesanan",
};

export const dynamic = "force-dynamic";

interface AdminBookingDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminBookingDetailPage({
  params,
}: AdminBookingDetailPageProps) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const detail = await getAdminBookingDetail(supabase, id);

  if (!detail) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col gap-4">
        <Link
          href="/admin/pemesanan"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon strokeWidth={1.5} className="size-3.5" />
          <span>Kembali ke Daftar Pemesanan</span>
        </Link>

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                className="text-2xl font-semibold tracking-tight text-foreground tabular-nums"
                data-testid="booking-detail-code"
              >
                {detail.booking_code}
              </h1>
              <CopyButton
                value={detail.booking_code}
                label="Salin Kode"
                copiedLabel="Tersalin"
                size="xs"
              />
              <BookingStatusBadge status={detail.status} />
              <PaymentSummaryBadgeTag
                badge={detail.payment_summary.payment_badge}
              />
              {detail.payment_summary.needs_refund ? (
                <Badge variant="danger" data-testid="booking-needs-refund-badge">
                  Perlu Refund
                </Badge>
              ) : null}
              <Badge variant="outline">
                {detail.source === "admin_manual"
                  ? "Booking Manual"
                  : "Website"}
              </Badge>
              <Badge variant="info" data-testid="booking-detail-room">
                {detail.room_name_snapshot}
              </Badge>
              {detail.room_unit_label_snapshot ? (
                <Badge
                  variant="secondary"
                  className="tabular-nums"
                  data-testid="booking-detail-room-unit"
                >
                  {detail.room_unit_label_snapshot}
                </Badge>
              ) : null}
            </div>

            <p className="text-xs text-muted-foreground tabular-nums">
              Dibuat pada{" "}
              {formatDateTimeWib(detail.created_at, detail.villa.timezone)}
              {detail.confirmed_at
                ? ` • Dikonfirmasi ${formatDateTimeWib(detail.confirmed_at, detail.villa.timezone)}`
                : ""}
              {detail.completed_at
                ? ` • Selesai ${formatDateTimeWib(detail.completed_at, detail.villa.timezone)}`
                : ""}
              {detail.cancelled_at
                ? ` • Dibatalkan ${formatDateTimeWib(detail.cancelled_at, detail.villa.timezone)}`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AdminRescheduleDialog booking={detail} />
            <AdminBookingStatusActions
              bookingId={detail.id}
              bookingCode={detail.booking_code}
              currentStatus={detail.status}
              netPaidAmount={detail.payment_summary.net_paid_amount}
            />
          </div>
        </div>
      </div>

      {/* Peringatan Perlu Refund (Overpaid > 0) */}
      {detail.payment_summary.overpaid_amount > 0 ? (
        <Alert variant="destructive" data-testid="overpaid-refund-alert">
          <AlertTriangleIcon strokeWidth={1.5} />
          <AlertTitle>Perlu Refund — Pembayaran Melebihi Total Tagihan</AlertTitle>
          <AlertDescription className="tabular-nums">
            Kas terverifikasi saat ini sebesar{" "}
            <strong>
              {formatRupiah(detail.payment_summary.net_paid_amount)}
            </strong>{" "}
            melebihi total tagihan aktif (
            <strong>{formatRupiah(detail.total_amount)}</strong>). Terdapat
            kelebihan bayar sebesar{" "}
            <strong>
              {formatRupiah(detail.payment_summary.overpaid_amount)}
            </strong>{" "}
            yang perlu dikembalikan ke tamu dan dicatat sebagai transaksi{" "}
            <strong>Refund</strong> di bagian Pembayaran.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Countdown Hold 24 Jam (bila awaiting_payment) */}
      {detail.status === "awaiting_payment" && detail.hold_expires_at ? (
        <HoldCountdown
          holdExpiresAt={detail.hold_expires_at}
          serverNow={detail.server_now}
          timeZone={detail.villa.timezone}
        />
      ) : null}

      {/* Alasan Pembatalan (bila cancelled) */}
      {detail.status === "cancelled" ? (
        <Alert variant="destructive">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Pesanan Telah Dibatalkan</AlertTitle>
          <AlertDescription>
            {detail.cancellation_reason
              ? `Alasan: ${detail.cancellation_reason}`
              : "Pesanan ini dibatalkan oleh pengelola tanpa keterangan tambahan."}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Konten Utama 2 Kolom */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri (7 cols): Jadwal & Tarif, Pembayaran, Diskon/Biaya Tambahan */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Ringkasan Menginap & Rincian Tarif */}
          <Card data-testid="booking-stay-pricing-card">
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2">
                <CalendarDaysIcon
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <span>Jadwal Menginap &amp; Rincian Biaya</span>
              </CardTitle>
              <CardDescription className="tabular-nums">
                <strong className="font-medium text-foreground">
                  {detail.room_name_snapshot}
                  {detail.room_unit_label_snapshot
                    ? ` (${detail.room_unit_label_snapshot})`
                    : ""}
                </strong>{" "}
                &bull; Check-in pukul {detail.villa.check_in_time}{" "}
                {getIndonesianTimeZoneAbbr(detail.villa.timezone)} &bull;
                Check-out pukul {detail.villa.check_out_time}{" "}
                {getIndonesianTimeZoneAbbr(detail.villa.timezone)}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-0.5 rounded-md border border-border bg-secondary/40 px-3.5 py-2.5">
                  <span className="text-xs text-muted-foreground">
                    Check-in
                  </span>
                  <span
                    className="text-sm font-semibold text-foreground tabular-nums"
                    data-testid="booking-detail-checkin"
                  >
                    {formatDateId(detail.check_in, { shortMonth: true })}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded-md border border-border bg-secondary/40 px-3.5 py-2.5">
                  <span className="text-xs text-muted-foreground">
                    Check-out
                  </span>
                  <span
                    className="text-sm font-semibold text-foreground tabular-nums"
                    data-testid="booking-detail-checkout"
                  >
                    {formatDateId(detail.check_out, { shortMonth: true })}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded-md border border-border bg-secondary/40 px-3.5 py-2.5">
                  <span className="text-xs text-muted-foreground">
                    Durasi &amp; Tamu
                  </span>
                  <span className="text-sm font-semibold text-foreground tabular-nums">
                    {detail.nights_count} malam &bull; {detail.guest_count} tamu
                  </span>
                </div>
              </div>

              {/* Rincian Per Malam */}
              {detail.price_breakdown.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Rincian Tarif Per Malam (
                    {formatDateRangeId(detail.check_in, detail.check_out)})
                  </p>
                  <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                    {detail.price_breakdown.map((night) => (
                      <li
                        key={night.date}
                        className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground tabular-nums">
                            {formatDateId(night.date, { shortMonth: true })}
                          </span>
                          <span className="text-muted-foreground">
                            {night.label}
                          </span>
                          {night.rate_type === "special" ? (
                            <Badge variant="pending" className="h-5 px-2 text-[0.6875rem]">
                              Peak Season
                            </Badge>
                          ) : null}
                        </div>
                        <span className="font-medium text-foreground tabular-nums">
                          {formatRupiah(night.price)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Total Snapshot */}
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Subtotal ({detail.nights_count} malam)
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatRupiah(detail.subtotal_amount)}
                  </span>
                </div>

                {detail.discount_amount > 0 ? (
                  <div className="flex items-start justify-between gap-4 text-status-confirmed-foreground">
                    <div className="flex flex-col">
                      <span>Diskon Negosiasi</span>
                      {detail.discount_reason ? (
                        <span className="text-xs text-muted-foreground">
                          {detail.discount_reason}
                        </span>
                      ) : null}
                    </div>
                    <span
                      className="shrink-0 font-medium tabular-nums"
                      data-testid="booking-detail-discount"
                    >
                      -{formatRupiah(detail.discount_amount)}
                    </span>
                  </div>
                ) : null}

                {detail.extra_charge_amount > 0 ? (
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="text-muted-foreground">
                        Biaya Tambahan
                      </span>
                      {detail.extra_charge_note ? (
                        <span className="text-xs text-muted-foreground">
                          {detail.extra_charge_note}
                        </span>
                      ) : null}
                    </div>
                    <span
                      className="shrink-0 font-medium text-foreground tabular-nums"
                      data-testid="booking-detail-extra-charge"
                    >
                      +{formatRupiah(detail.extra_charge_amount)}
                    </span>
                  </div>
                ) : null}

                <Separator />

                <div className="flex items-center justify-between text-base font-semibold text-foreground">
                  <span>Total Biaya</span>
                  <span
                    className="tabular-nums"
                    data-testid="booking-detail-total"
                  >
                    {formatRupiah(detail.total_amount)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Minimal DP ({detail.dp_percentage_snapshot}% dari subtotal
                    setelah diskon)
                  </span>
                  <span
                    className="font-medium text-primary tabular-nums"
                    data-testid="booking-detail-dp"
                  >
                    {formatRupiah(detail.dp_amount)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pembayaran & Verifikasi Bukti */}
          <AdminBookingPaymentsCard booking={detail} />

          {/* Edit Diskon & Biaya Tambahan */}
          <AdminAdjustmentsCard booking={detail} />
        </div>

        {/* Kolom Kanan (5 cols): Data Tamu, 4 Preset WhatsApp, Catatan Internal */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* Informasi Tamu */}
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2">
                <UserIcon
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <span>Informasi Tamu</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-col gap-3.5 text-sm">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">
                  Nama Lengkap
                </span>
                <span className="font-semibold text-foreground">
                  {detail.guest_name}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    Nomor WhatsApp
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                    <PhoneIcon
                      strokeWidth={1.5}
                      className="size-3.5 text-muted-foreground"
                    />
                    {formatWhatsappDisplay(detail.guest_whatsapp)}
                  </span>
                </div>
                <CopyButton
                  value={detail.guest_whatsapp}
                  label="Salin"
                  copiedLabel="Tersalin"
                  size="xs"
                />
              </div>

              {detail.guest_email ? (
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Email</span>
                  <span className="inline-flex items-center gap-1.5 text-foreground">
                    <MailIcon
                      strokeWidth={1.5}
                      className="size-3.5 text-muted-foreground"
                    />
                    {detail.guest_email}
                  </span>
                </div>
              ) : null}

              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">
                  Jumlah Tamu
                </span>
                <span className="inline-flex items-center gap-1.5 text-foreground tabular-nums">
                  <UsersIcon
                    strokeWidth={1.5}
                    className="size-3.5 text-muted-foreground"
                  />
                  {detail.guest_count} orang
                </span>
              </div>

              {detail.customer_address ? (
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    Alamat Pelanggan
                  </span>
                  <span className="text-foreground">
                    {detail.customer_address}
                  </span>
                </div>
              ) : null}

              <Separator />

              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  Permintaan Khusus Tamu
                </span>
                <p className="text-sm leading-relaxed text-foreground">
                  {detail.special_requests
                    ? detail.special_requests
                    : "Tidak ada permintaan khusus."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* 4 Preset 1-Klik WhatsApp Pelanggan */}
          <AdminWhatsAppPresetsCard
            key={`${detail.status}-${detail.cancellation_reason ?? ""}-${detail.payments.filter((p) => p.status === "rejected").length}`}
            booking={detail}
          />

          {/* Catatan Internal Pengelola & Riwayat Reschedule */}
          <AdminNotesCard
            bookingId={detail.id}
            initialNotes={detail.admin_notes}
          />
        </div>
      </div>
    </div>
  );
}
