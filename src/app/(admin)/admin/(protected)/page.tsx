import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  CalendarCheck2Icon,
  CalendarClockIcon,
  CalendarDaysIcon,
  ClockIcon,
  PlusIcon,
  ReceiptTextIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import {
  PAYMENT_TYPE_LABEL,
  PaymentSummaryBadgeTag,
} from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAdminDashboardData } from "@/features/admin/dashboard-queries";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateId,
  formatDateRangeId,
  formatDateTimeWib,
  formatNumberId,
  formatRupiah,
} from "@/lib/format";

export const metadata: Metadata = {
  title: {
    absolute: "Dashboard | Panel Pengelola Villa Pondok Rumi",
  },
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const { supabase, admin } = await requireAdmin();
  const data = await getAdminDashboardData(supabase);
  const { kpis, pendingProofQueue, upcomingReservations } = data;

  const todayActivitySummary = (() => {
    const items: string[] = [];
    if (kpis.todayCheckIn) {
      items.push(`Check-in: ${kpis.todayCheckIn.guest_name}`);
    }
    if (kpis.todayCheckOut) {
      items.push(`Check-out: ${kpis.todayCheckOut.guest_name}`);
    }
    return items.length > 0
      ? items.join(" • ")
      : "Tidak ada check-in / check-out hari ini";
  })();

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Selamat datang,{" "}
            <span className="font-medium text-foreground">
              {admin.fullName}
            </span>{" "}
            &bull;{" "}
            <span className="tabular-nums">
              {formatDateId(data.todayIso, { includeWeekday: true })}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            render={<Link href="/admin/pemesanan" />}
            nativeButton={false}
          >
            Semua Pemesanan
          </Button>
          <Button
            variant="default"
            render={<Link href="/admin/pemesanan?baru=1" />}
            nativeButton={false}
            data-testid="dashboard-new-booking-button"
          >
            <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
            Booking Manual
          </Button>
        </div>
      </div>

      {/* Indikator Check-in / Check-out Hari Ini */}
      {kpis.todayCheckIn || kpis.todayCheckOut ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-confirmed-border bg-status-confirmed/60 px-4 py-3 text-sm text-status-confirmed-foreground">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            {kpis.todayCheckIn ? (
              <span className="inline-flex items-center gap-2">
                <Badge variant="confirmed">Check-in Hari Ini</Badge>
                <Link
                  href={`/admin/pemesanan/${kpis.todayCheckIn.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {kpis.todayCheckIn.guest_name} (
                  <span className="tabular-nums">
                    {kpis.todayCheckIn.booking_code}
                  </span>
                  )
                </Link>
              </span>
            ) : null}

            {kpis.todayCheckOut ? (
              <span className="inline-flex items-center gap-2">
                <Badge variant="info">Check-out Hari Ini</Badge>
                <Link
                  href={`/admin/pemesanan/${kpis.todayCheckOut.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {kpis.todayCheckOut.guest_name} (
                  <span className="tabular-nums">
                    {kpis.todayCheckOut.booking_code}
                  </span>
                  )
                </Link>
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* 5 KPI Cards Datar Ber-Hairline */}
      <section
        aria-label="Indikator Kinerja Utama"
        data-testid="admin-kpi-grid"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6"
      >
        {/* KPI 1: Total Pemesanan */}
        <Card className="xl:col-span-2" data-testid="kpi-total-bookings">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Total Pemesanan ({data.monthLabel})
            </CardDescription>
            <CalendarCheck2Icon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatNumberId(kpis.totalBookingsMonth)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Sepanjang waktu:{" "}
              <span className="font-medium text-foreground">
                {formatNumberId(kpis.totalBookingsAllTime)}
              </span>{" "}
              (dikonfirmasi &amp; selesai)
            </p>
          </CardContent>
        </Card>

        {/* KPI 2: Booking / Aktivitas Hari Ini */}
        <Card className="xl:col-span-2" data-testid="kpi-today-bookings">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Booking Hari Ini
            </CardDescription>
            <CalendarClockIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatNumberId(kpis.todayNewBookingsCount)}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {todayActivitySummary}
            </p>
          </CardContent>
        </Card>

        {/* KPI 3: Reservasi Mendatang */}
        <Card className="xl:col-span-2" data-testid="kpi-upcoming-reservations">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Reservasi Mendatang
            </CardDescription>
            <CalendarDaysIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatNumberId(kpis.upcomingReservationsCount)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {kpis.nearestUpcomingCheckIn
                ? `Terdekat: ${formatDateId(kpis.nearestUpcomingCheckIn, {
                    shortMonth: true,
                  })}`
                : "Belum ada reservasi terkonfirmasi"}
            </p>
          </CardContent>
        </Card>

        {/* KPI 4: Menunggu Pembayaran / Verifikasi */}
        <Card className="xl:col-span-3" data-testid="kpi-waiting-verification">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Menunggu Pembayaran / Verifikasi
            </CardDescription>
            <ClockIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {formatNumberId(kpis.waitingPaymentOrConfirmationCount)}
              </p>
              <span className="text-xs text-muted-foreground">pesanan</span>
              {kpis.pendingProofsCount > 0 ? (
                <a href="#antrean-verifikasi">
                  <Badge variant="pending" className="tabular-nums">
                    {formatNumberId(kpis.pendingProofsCount)} bukti perlu
                    verifikasi
                  </Badge>
                </a>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {kpis.pendingProofsCount > 0
                ? "Segera periksa bukti transfer di antrean verifikasi di bawah."
                : "Tidak ada bukti transfer yang menunggu pemeriksaan."}
            </p>
          </CardContent>
        </Card>

        {/* KPI 5: Total Pendapatan */}
        <Card className="xl:col-span-3" data-testid="kpi-total-revenue">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Total Pendapatan ({data.monthLabel})
            </CardDescription>
            <WalletIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatRupiah(kpis.monthlyVerifiedRevenue)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Kumulatif terverifikasi:{" "}
              <span className="font-medium text-foreground">
                {formatRupiah(kpis.cumulativeVerifiedRevenue)}
              </span>
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Panel Aksi Cepat: Antrean Verifikasi + 5 Reservasi Mendatang */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Antrean Verifikasi Bukti Transfer */}
        <Card
          id="antrean-verifikasi"
          className="xl:col-span-7"
          data-testid="dashboard-pending-proofs-card"
        >
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <ReceiptTextIcon
                strokeWidth={1.5}
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <span>Antrean Verifikasi Bukti Transfer</span>
            </CardTitle>
            <CardDescription>
              Diurutkan dari unggahan terlama agar tamu segera mendapat
              kepastian jadwal.
            </CardDescription>
            {kpis.pendingProofsCount > 0 ? (
              <CardAction>
                <Badge variant="pending" className="tabular-nums">
                  {formatNumberId(kpis.pendingProofsCount)} menunggu
                </Badge>
              </CardAction>
            ) : null}
          </CardHeader>

          <CardContent>
            {pendingProofQueue.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  Antrean verifikasi bersih
                </p>
                <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Saat tamu mengunggah bukti transfer DP atau pelunasan melalui
                  halaman Cek Pesanan, antreannya akan tampil di sini.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {pendingProofQueue.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/pemesanan/${item.booking_id}#pembayaran`}
                          className="text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline tabular-nums"
                        >
                          {item.booking_code}
                        </Link>
                        <span className="text-sm text-foreground">
                          {item.guest_name}
                        </span>
                        <Badge variant="secondary">
                          {PAYMENT_TYPE_LABEL[item.payment_type]}
                        </Badge>
                      </div>

                      <p className="text-xs text-muted-foreground tabular-nums">
                        <span className="font-medium text-primary">
                          {item.room_name_snapshot}
                          {item.room_unit_label_snapshot
                            ? ` (${item.room_unit_label_snapshot})`
                            : ""}
                        </span>{" "}
                        &bull; {formatDateRangeId(item.check_in, item.check_out)}{" "}
                        &bull; {item.payment_method} &bull; Diunggah{" "}
                        {formatDateTimeWib(item.created_at, data.timeZone)}
                      </p>

                      {item.sender_note ? (
                        <p className="truncate text-xs text-muted-foreground">
                          Catatan: {item.sender_note}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <span className="text-sm font-semibold text-foreground tabular-nums">
                        {formatRupiah(item.amount)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        render={
                          <Link
                            href={`/admin/pemesanan/${item.booking_id}#pembayaran`}
                          />
                        }
                        nativeButton={false}
                      >
                        Periksa
                        <ArrowRightIcon
                          data-icon="inline-end"
                          strokeWidth={1.5}
                        />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* 5 Reservasi Mendatang Terdekat */}
        <Card
          className="xl:col-span-5"
          data-testid="dashboard-upcoming-reservations-card"
        >
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <CalendarDaysIcon
                strokeWidth={1.5}
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <span>5 Reservasi Mendatang Terdekat</span>
            </CardTitle>
            <CardDescription>
              Jadwal tamu terkonfirmasi mulai hari ini.
            </CardDescription>
            <CardAction>
              <Button
                variant="ghost"
                size="xs"
                render={<Link href="/admin/pemesanan?status=confirmed" />}
                nativeButton={false}
              >
                Lihat semua
              </Button>
            </CardAction>
          </CardHeader>

          <CardContent>
            {upcomingReservations.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  Belum ada reservasi mendatang
                </p>
                <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                  Reservasi yang sudah berstatus Dikonfirmasi akan muncul di
                  daftar ini.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {upcomingReservations.map((booking) => (
                  <li
                    key={booking.id}
                    className="py-3.5 first:pt-0 last:pb-0"
                  >
                    <Link
                      href={`/admin/pemesanan/${booking.id}`}
                      className="group flex flex-col gap-2 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                            {booking.guest_name}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            <span className="font-medium text-primary">
                              {booking.room_name_snapshot}
                              {booking.room_unit_label_snapshot
                                ? ` (${booking.room_unit_label_snapshot})`
                                : ""}
                            </span>{" "}
                            &bull; {booking.booking_code} &bull;{" "}
                            <span className="inline-flex items-center gap-1">
                              <UsersIcon
                                strokeWidth={1.5}
                                className="inline size-3"
                              />
                              {booking.guest_count} tamu
                            </span>
                          </span>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                          <PaymentSummaryBadgeTag
                            badge={booking.payment_summary.payment_badge}
                          />
                          {booking.payment_summary.needs_refund ? (
                            <Badge variant="danger">Perlu Refund</Badge>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                        <span>
                          {formatDateRangeId(
                            booking.check_in,
                            booking.check_out
                          )}{" "}
                          ({booking.nights_count} malam)
                        </span>
                        <span className="font-medium text-foreground">
                          {formatRupiah(booking.total_amount)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
