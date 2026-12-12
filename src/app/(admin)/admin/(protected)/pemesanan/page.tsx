import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  UsersIcon,
} from "lucide-react";
import {
  BookingStatusBadge,
  PaymentSummaryBadgeTag,
} from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getAdminBookingList,
  getAdminManualBookingContext,
} from "@/features/booking/admin-queries";
import { ADMIN_BOOKING_STATUS_OPTIONS } from "@/features/booking/admin-schemas";
import { AdminBookingFilters } from "@/features/booking/components/admin-booking-filters";
import { AdminManualBookingTrigger } from "@/features/booking/components/admin-manual-booking-trigger";
import { getPublicVillaRooms } from "@/features/villa/queries";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateRangeId,
  formatNumberId,
  formatRupiah,
  parseIsoDateStrict,
} from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";
import type { BookingStatus } from "@/types/action";

export const metadata: Metadata = {
  title: "Manajemen Pemesanan",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;

interface AdminBookingsPageProps {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    kamar?: string | string[];
    from?: string | string[];
    to?: string | string[];
    page?: string | string[];
    baru?: string | string[];
  }>;
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

function parseStatusParam(raw: string): BookingStatus | "all" {
  return ADMIN_BOOKING_STATUS_OPTIONS.includes(raw as BookingStatus)
    ? (raw as BookingStatus)
    : "all";
}

function buildPageHref(params: {
  q: string;
  status: BookingStatus | "all";
  roomId: string;
  from: string;
  to: string;
  page: number;
}): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.status !== "all") qs.set("status", params.status);
  if (params.roomId && params.roomId !== "all") qs.set("kamar", params.roomId);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.page > 1) qs.set("page", String(params.page));
  const query = qs.toString();
  return query ? `/admin/pemesanan?${query}` : "/admin/pemesanan";
}

export default async function AdminBookingsPage({
  searchParams,
}: AdminBookingsPageProps) {
  const { supabase } = await requireAdmin();
  const rawParams = await searchParams;

  const q = readSingleParam(rawParams.q).trim();
  const status = parseStatusParam(readSingleParam(rawParams.status).trim());
  const roomId = readSingleParam(rawParams.kamar).trim() || "all";
  const rawFrom = readSingleParam(rawParams.from).trim();
  const rawTo = readSingleParam(rawParams.to).trim();
  const from = parseIsoDateStrict(rawFrom) ? rawFrom : "";
  const to = parseIsoDateStrict(rawTo) ? rawTo : "";
  const rawPage = Number(readSingleParam(rawParams.page));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const openNewDialog = readSingleParam(rawParams.baru) === "1";

  const [listResult, rooms, manualContext] = await Promise.all([
    getAdminBookingList(supabase, {
      q,
      status,
      roomId,
      from,
      to,
      page,
      pageSize: PAGE_SIZE,
    }),
    getPublicVillaRooms(),
    openNewDialog ? getAdminManualBookingContext(supabase) : Promise.resolve(null),
  ]);

  const startIndex =
    listResult.totalCount === 0
      ? 0
      : (listResult.page - 1) * listResult.pageSize + 1;
  const endIndex = Math.min(
    listResult.totalCount,
    listResult.page * listResult.pageSize
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Manajemen Pemesanan
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            Total{" "}
            <span className="font-medium text-foreground">
              {formatNumberId(listResult.totalCount)}
            </span>{" "}
            pemesanan sesuai filter aktif.
          </p>
        </div>

        <AdminManualBookingTrigger
          initialContext={manualContext}
          defaultOpen={openNewDialog}
        />
      </div>

      {/* Filter & Pencarian */}
      <AdminBookingFilters
        initialQ={q}
        initialStatus={status}
        initialRoomId={roomId}
        rooms={rooms}
        initialFrom={from}
        initialTo={to}
      />

      {/* Tabel / Daftar Pemesanan */}
      {listResult.items.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-2">
            <p className="text-base font-semibold text-foreground">
              Belum ada pemesanan yang cocok
            </p>
            <p className="text-sm text-muted-foreground">
              Ubah kata kunci pencarian, status, atau rentang tanggal check-in,
              atau buat pemesanan manual baru.
            </p>
          </div>
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          {/* Desktop Table */}
          <div className="hidden md:block">
            <Table data-testid="admin-bookings-table">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Kode Booking</TableHead>
                  <TableHead>Tamu</TableHead>
                  <TableHead>Jadwal Menginap</TableHead>
                  <TableHead>Total &amp; Pembayaran</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listResult.items.map((booking) => (
                  <TableRow key={booking.id} data-testid="admin-booking-row">
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Link
                          href={`/admin/pemesanan/${booking.id}`}
                          className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline tabular-nums"
                        >
                          {booking.booking_code}
                        </Link>
                        {booking.source === "admin_manual" ? (
                          <span className="text-[0.6875rem] text-muted-foreground">
                            Booking Manual
                          </span>
                        ) : (
                          <span className="text-[0.6875rem] text-muted-foreground">
                            Website
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">
                          {booking.guest_name}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatWhatsappDisplay(booking.guest_whatsapp)}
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

                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="font-semibold text-foreground tabular-nums">
                          {formatRupiah(booking.total_amount)}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PaymentSummaryBadgeTag
                            badge={booking.payment_summary.payment_badge}
                          />
                          {booking.payment_summary.needs_refund ? (
                            <Badge variant="danger">Perlu Refund</Badge>
                          ) : null}
                          {booking.pending_proofs_count > 0 ? (
                            <Badge variant="pending" className="tabular-nums">
                              {booking.pending_proofs_count} bukti baru
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <BookingStatusBadge status={booking.status} />
                    </TableCell>

                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href={`/admin/pemesanan/${booking.id}`} />}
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
            {listResult.items.map((booking) => (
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
                      <span className="text-sm font-medium text-foreground">
                        {booking.guest_name}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatWhatsappDisplay(booking.guest_whatsapp)}
                      </span>
                    </div>
                    <BookingStatusBadge status={booking.status} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium text-primary">
                      {booking.room_name_snapshot}
                      {booking.room_unit_label_snapshot
                        ? ` • ${booking.room_unit_label_snapshot}`
                        : ""}
                    </span>
                    <span>
                      {formatDateRangeId(booking.check_in, booking.check_out)} (
                      {booking.nights_count} malam)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <UsersIcon strokeWidth={1.5} className="size-3" />
                      {booking.guest_count} tamu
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
                      {booking.pending_proofs_count > 0 ? (
                        <Badge variant="pending" className="tabular-nums">
                          {booking.pending_proofs_count} bukti baru
                        </Badge>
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

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-secondary/40 px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <p className="tabular-nums">
              Menampilkan{" "}
              <span className="font-medium text-foreground">
                {formatNumberId(startIndex)}–{formatNumberId(endIndex)}
              </span>{" "}
              dari{" "}
              <span className="font-medium text-foreground">
                {formatNumberId(listResult.totalCount)}
              </span>{" "}
              pemesanan (Halaman {listResult.page} dari {listResult.totalPages})
            </p>

            <div className="flex items-center gap-2">
              {listResult.page > 1 ? (
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <Link
                      href={buildPageHref({
                        q,
                        status,
                        roomId,
                        from,
                        to,
                        page: listResult.page - 1,
                      })}
                    />
                  }
                  nativeButton={false}
                >
                  <ChevronLeftIcon data-icon="inline-start" strokeWidth={1.5} />
                  Sebelumnya
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  <ChevronLeftIcon data-icon="inline-start" strokeWidth={1.5} />
                  Sebelumnya
                </Button>
              )}

              {listResult.page < listResult.totalPages ? (
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <Link
                      href={buildPageHref({
                        q,
                        status,
                        roomId,
                        from,
                        to,
                        page: listResult.page + 1,
                      })}
                    />
                  }
                  nativeButton={false}
                >
                  Berikutnya
                  <ChevronRightIcon data-icon="inline-end" strokeWidth={1.5} />
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  Berikutnya
                  <ChevronRightIcon data-icon="inline-end" strokeWidth={1.5} />
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
