import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  WalletIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import {
  getAdminPaymentBookingOptions,
  getAdminPaymentLedger,
} from "@/features/payments/admin-queries";
import {
  buildAdminPaymentHref,
  parseAdminPaymentSearchParams,
} from "@/features/payments/admin-schemas";
import { AdminManualPaymentDialog } from "@/features/payments/components/admin-manual-payment-dialog";
import { AdminPaymentFilters } from "@/features/payments/components/admin-payment-filters";
import { AdminPaymentLedgerClient } from "@/features/payments/components/admin-payment-ledger-client";
import { requireAdmin } from "@/lib/auth";
import { formatNumberId, formatRupiah } from "@/lib/format";

export const metadata: Metadata = {
  title: "Manajemen Pembayaran",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;

interface AdminPaymentsPageProps {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    type?: string | string[];
    payment_type?: string | string[];
    method?: string | string[];
    payment_method?: string | string[];
    from?: string | string[];
    to?: string | string[];
    page?: string | string[];
  }>;
}

export default async function AdminPaymentsPage({
  searchParams,
}: AdminPaymentsPageProps) {
  const { supabase } = await requireAdmin();
  const rawParams = await searchParams;
  const filters = parseAdminPaymentSearchParams(rawParams);

  const [ledger, bookingOptions] = await Promise.all([
    getAdminPaymentLedger(supabase, {
      ...filters,
      pageSize: PAGE_SIZE,
    }),
    getAdminPaymentBookingOptions(supabase),
  ]);

  const startIndex =
    ledger.totalCount === 0 ? 0 : (ledger.page - 1) * ledger.pageSize + 1;
  const endIndex = Math.min(ledger.totalCount, ledger.page * ledger.pageSize);

  const filterKey = JSON.stringify({
    q: filters.q,
    status: filters.status,
    paymentType: filters.paymentType,
    paymentMethod: filters.paymentMethod,
    from: filters.from,
    to: filters.to,
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <p className="type-micro">Buku Besar Keuangan</p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Manajemen Pembayaran
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            Menampilkan{" "}
            <span className="font-medium text-foreground">
              {formatNumberId(ledger.totalCount)}
            </span>{" "}
            transaksi pembayaran sesuai filter aktif.
          </p>
        </div>

        <AdminManualPaymentDialog
          bookingOptions={bookingOptions}
          todayIso={ledger.todayIso}
        />
      </div>

      {/* Banner Antrean Menunggu Verifikasi */}
      {ledger.pendingVerificationCount > 0 &&
      filters.status !== "pending_verification" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-pending-border bg-status-pending/70 px-4 py-3 text-sm text-status-pending-foreground">
          <div className="flex items-center gap-2.5">
            <ClockIcon
              strokeWidth={1.5}
              className="size-4 shrink-0"
              aria-hidden="true"
            />
            <span className="tabular-nums">
              Terdapat{" "}
              <strong>{formatNumberId(ledger.pendingVerificationCount)}</strong>{" "}
              bukti transfer yang menunggu verifikasi pengelola.
            </span>
          </div>

          <Button
            variant="outline"
            size="sm"
            render={
              <Link
                href={buildAdminPaymentHref({
                  status: "pending_verification",
                })}
              />
            }
            nativeButton={false}
          >
            Tampilkan Menunggu Verifikasi
          </Button>
        </div>
      ) : null}

      {/* Ringkasan KPI Buku Besar (sesuai filter aktif) */}
      <section
        aria-label="Ringkasan transaksi pembayaran"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Kas Bersih Terverifikasi
            </CardDescription>
            <WalletIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-0.5">
            <p className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatRupiah(ledger.totals.verifiedNet)}
            </p>
            <p className="text-xs text-muted-foreground">
              Kas masuk dikurangi refund (sesuai filter)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Kas Masuk Terverifikasi
            </CardDescription>
            <ArrowDownLeftIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-status-confirmed-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-0.5">
            <p className="text-xl font-semibold tracking-tight text-status-confirmed-foreground tabular-nums">
              {formatRupiah(ledger.totals.verifiedInflow)}
            </p>
            <p className="text-xs text-muted-foreground">
              DP, pelunasan, &amp; biaya tambahan
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Total Refund Terverifikasi
            </CardDescription>
            <ArrowUpRightIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-status-danger-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-0.5">
            <p className="text-xl font-semibold tracking-tight text-status-danger-foreground tabular-nums">
              {formatRupiah(ledger.totals.verifiedRefund)}
            </p>
            <p className="text-xs text-muted-foreground">
              Pengembalian dana terverifikasi
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardDescription className="text-xs font-medium tracking-wide uppercase">
              Menunggu Verifikasi
            </CardDescription>
            <ClockIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-status-pending-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <p className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
                {formatNumberId(ledger.totals.pendingCountInFilter)}
              </p>
              <Badge variant="pending" className="tabular-nums">
                {formatRupiah(ledger.totals.pendingAmountInFilter)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Antrean bukti pada filter aktif
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Filter Buku Besar */}
      <AdminPaymentFilters
        key={filterKey}
        initialQ={filters.q}
        initialStatus={filters.status}
        initialPaymentType={filters.paymentType}
        initialPaymentMethod={filters.paymentMethod}
        initialFrom={filters.from}
        initialTo={filters.to}
        availableMethods={ledger.availableMethods}
        pendingVerificationCount={ledger.pendingVerificationCount}
      />

      {/* Tabel / Daftar Transaksi Pembayaran */}
      {ledger.items.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-2">
            <p className="text-base font-semibold text-foreground">
              Belum ada transaksi pembayaran yang cocok
            </p>
            <p className="text-sm text-muted-foreground">
              Sesuaikan filter status, jenis pembayaran, metode, atau rentang
              tanggal bayar, atau catat pembayaran manual baru.
            </p>
          </div>
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          <AdminPaymentLedgerClient
            items={ledger.items}
            timeZone={ledger.timeZone}
          />

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-secondary/40 px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <p className="tabular-nums">
              Menampilkan{" "}
              <span className="font-medium text-foreground">
                {formatNumberId(startIndex)}–{formatNumberId(endIndex)}
              </span>{" "}
              dari{" "}
              <span className="font-medium text-foreground">
                {formatNumberId(ledger.totalCount)}
              </span>{" "}
              transaksi (Halaman {ledger.page} dari {ledger.totalPages})
            </p>

            <div className="flex items-center gap-2">
              {ledger.page > 1 ? (
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <Link
                      href={buildAdminPaymentHref({
                        ...filters,
                        page: ledger.page - 1,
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

              {ledger.page < ledger.totalPages ? (
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <Link
                      href={buildAdminPaymentHref({
                        ...filters,
                        page: ledger.page + 1,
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
