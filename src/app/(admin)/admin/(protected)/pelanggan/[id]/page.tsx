import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  MessageCircleIcon,
  PhoneIcon,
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
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CopyButton } from "@/features/booking/components/copy-button";
import { AdminCustomerEditForm } from "@/features/customers/components/admin-customer-edit-form";
import { buildAdminCustomerChatUrl } from "@/features/customers/helpers";
import { getAdminCustomerDetail } from "@/features/customers/queries";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateId,
  formatDateRangeId,
  formatDateTimeWib,
  formatNumberId,
  formatRupiah,
} from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";

export const metadata: Metadata = {
  title: "Detail Pelanggan",
};

export const dynamic = "force-dynamic";

interface AdminCustomerDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCustomerDetailPage({
  params,
}: AdminCustomerDetailPageProps) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const detail = await getAdminCustomerDetail(supabase, id);

  if (!detail) {
    notFound();
  }

  const waUrl = buildAdminCustomerChatUrl({
    whatsappNumber: detail.whatsapp_number,
    customerName: detail.full_name,
    villaName: detail.villaName,
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col gap-4">
        <Link
          href="/admin/pelanggan"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon strokeWidth={1.5} className="size-3.5" />
          <span>Kembali ke Data Pelanggan</span>
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex flex-col gap-1.5">
            <h1
              className="text-2xl font-semibold tracking-tight text-foreground"
              data-testid="customer-detail-name"
            >
              {detail.full_name}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                <PhoneIcon
                  strokeWidth={1.5}
                  className="size-3.5 text-muted-foreground"
                />
                {formatWhatsappDisplay(detail.whatsapp_number)}
              </span>
              <CopyButton
                value={detail.whatsapp_number}
                label="Salin WA"
                copiedLabel="Tersalin"
                size="xs"
              />
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              Terdaftar sejak{" "}
              {formatDateTimeWib(detail.created_at, detail.timeZone)}
            </p>
          </div>

          {waUrl ? (
            <Button
              variant="default"
              render={
                <a href={waUrl} target="_blank" rel="noopener noreferrer" />
              }
              nativeButton={false}
              data-testid="customer-detail-wa-button"
            >
              <MessageCircleIcon data-icon="inline-start" strokeWidth={1.5} />
              Hubungi via WhatsApp
            </Button>
          ) : null}
        </div>
      </div>

      {/* Ringkasan KPI Pelanggan (3 Flat Hairline Cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-4 py-3.5">
          <span className="text-xs text-muted-foreground">
            Jumlah Pemesanan
          </span>
          <span
            className="text-xl font-semibold text-foreground tabular-nums"
            data-testid="customer-booking-count"
          >
            {formatNumberId(detail.booking_count)} pesanan
          </span>
        </div>

        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-4 py-3.5">
          <span className="text-xs text-muted-foreground">
            Total Belanja Terverifikasi
          </span>
          <span
            className="text-xl font-semibold text-primary tabular-nums"
            data-testid="customer-verified-spend"
          >
            {formatRupiah(detail.verified_spend)}
          </span>
          <span className="text-[0.6875rem] text-muted-foreground">
            Kas masuk terverifikasi dikurangi refund
          </span>
        </div>

        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-4 py-3.5">
          <span className="text-xs text-muted-foreground">
            Jadwal Check-in Terbaru
          </span>
          <span className="text-xl font-semibold text-foreground tabular-nums">
            {detail.latest_check_in
              ? formatDateId(detail.latest_check_in, { shortMonth: true })
              : "Belum ada"}
          </span>
        </div>
      </div>

      {/* Form Edit Profil & Catatan Internal */}
      <AdminCustomerEditForm
        customerId={detail.id}
        whatsappNumber={detail.whatsapp_number}
        initialFullName={detail.full_name}
        initialEmail={detail.email}
        initialAddress={detail.address}
        initialInternalNotes={detail.internal_notes}
      />

      {/* Riwayat Lengkap Pemesanan Pelanggan */}
      <Card className="gap-0 py-0" data-testid="customer-booking-history-card">
        <CardHeader className="border-b border-border py-4">
          <CardTitle className="flex items-center gap-2">
            <CalendarDaysIcon
              strokeWidth={1.5}
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>Riwayat Pemesanan Lengkap</span>
          </CardTitle>
          <CardDescription className="tabular-nums">
            Seluruh {formatNumberId(detail.booking_count)} pemesanan yang pernah
            tercatat atas nama pelanggan ini.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          {detail.bookings.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-sm font-medium text-foreground">
                Belum ada riwayat pemesanan
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Pemesanan oleh pelanggan ini akan tampil di sini secara
                otomatis.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table data-testid="customer-bookings-table">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Kode Booking</TableHead>
                      <TableHead>Jadwal Menginap</TableHead>
                      <TableHead className="text-right">Total Biaya</TableHead>
                      <TableHead>Status Pembayaran</TableHead>
                      <TableHead>Status Pemesanan</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.bookings.map((booking) => (
                      <TableRow
                        key={booking.id}
                        data-testid="customer-booking-row"
                      >
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <Link
                              href={`/admin/pemesanan/${booking.id}`}
                              className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline tabular-nums"
                            >
                              {booking.booking_code}
                            </Link>
                            <span className="text-[0.6875rem] text-muted-foreground">
                              {booking.source === "admin_manual"
                                ? "Booking Manual"
                                : "Website"}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col gap-0.5 tabular-nums">
                            <span className="text-xs font-semibold text-primary">
                              {booking.room_name_snapshot}
                              {booking.room_unit_label_snapshot
                                ? ` • ${booking.room_unit_label_snapshot}`
                                : ""}
                            </span>
                            <span className="text-foreground">
                              {formatDateRangeId(
                                booking.check_in,
                                booking.check_out
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {booking.nights_count} malam &bull;{" "}
                              {booking.guest_count} tamu
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex flex-col items-end gap-0.5 tabular-nums">
                            <span className="font-semibold text-foreground">
                              {formatRupiah(booking.total_amount)}
                            </span>
                            <span className="text-[0.6875rem] text-muted-foreground">
                              Terbayar:{" "}
                              {formatRupiah(
                                booking.payment_summary.net_paid_amount
                              )}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PaymentSummaryBadgeTag
                              badge={booking.payment_summary.payment_badge}
                            />
                            {booking.payment_summary.needs_refund ? (
                              <Badge variant="danger">Perlu Refund</Badge>
                            ) : null}
                          </div>
                        </TableCell>

                        <TableCell>
                          <BookingStatusBadge status={booking.status} />
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            render={
                              <Link href={`/admin/pemesanan/${booking.id}`} />
                            }
                            nativeButton={false}
                          >
                            Detail
                            <ArrowRightIcon
                              data-icon="inline-end"
                              strokeWidth={1.5}
                            />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards */}
              <ul className="flex flex-col divide-y divide-border md:hidden">
                {detail.bookings.map((booking) => (
                  <li key={booking.id} className="p-4">
                    <Link
                      href={`/admin/pemesanan/${booking.id}`}
                      className="flex flex-col gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-semibold text-foreground tabular-nums">
                            {booking.booking_code}
                          </span>
                          <span className="text-xs font-medium text-primary">
                            {booking.room_name_snapshot}
                            {booking.room_unit_label_snapshot
                              ? ` • ${booking.room_unit_label_snapshot}`
                              : ""}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatDateRangeId(
                              booking.check_in,
                              booking.check_out
                            )}{" "}
                            ({booking.nights_count} malam)
                          </span>
                        </div>
                        <BookingStatusBadge status={booking.status} />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <UsersIcon strokeWidth={1.5} className="size-3" />
                          {booking.guest_count} tamu
                        </span>
                        <span>
                          Terbayar:{" "}
                          {formatRupiah(
                            booking.payment_summary.net_paid_amount
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PaymentSummaryBadgeTag
                            badge={booking.payment_summary.payment_badge}
                          />
                          {booking.payment_summary.needs_refund ? (
                            <Badge variant="danger">Perlu Refund</Badge>
                          ) : null}
                        </div>
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {formatRupiah(booking.total_amount)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
