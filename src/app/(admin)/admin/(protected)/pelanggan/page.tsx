import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
  StickyNoteIcon,
} from "lucide-react";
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
import { AdminCustomerFilters } from "@/features/customers/components/admin-customer-filters";
import { buildAdminCustomerChatUrl } from "@/features/customers/helpers";
import { getAdminCustomerList } from "@/features/customers/queries";
import { requireAdmin } from "@/lib/auth";
import { formatNumberId, formatRupiah } from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";

export const metadata: Metadata = {
  title: "Manajemen Data Pelanggan",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;

interface AdminCustomersPageProps {
  searchParams: Promise<{
    q?: string | string[];
    page?: string | string[];
  }>;
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

function buildPageHref(params: { q: string; page: number }): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.page > 1) qs.set("page", String(params.page));
  const query = qs.toString();
  return query ? `/admin/pelanggan?${query}` : "/admin/pelanggan";
}

export default async function AdminCustomersPage({
  searchParams,
}: AdminCustomersPageProps) {
  const { supabase } = await requireAdmin();
  const rawParams = await searchParams;

  const q = readSingleParam(rawParams.q).trim();
  const rawPage = Number(readSingleParam(rawParams.page));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const listResult = await getAdminCustomerList(supabase, {
    q,
    page,
    pageSize: PAGE_SIZE,
  });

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
      <div className="flex flex-col gap-1">
        <p className="type-micro">Direktori Tamu &amp; CRM</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Manajemen Data Pelanggan
        </h1>
        <p className="text-sm text-muted-foreground tabular-nums">
          Total{" "}
          <span className="font-medium text-foreground">
            {formatNumberId(listResult.totalCount)}
          </span>{" "}
          pelanggan tercatat
          {q ? ` untuk pencarian "${q}"` : ""}.
        </p>
      </div>

      {/* Pencarian */}
      <AdminCustomerFilters key={q} initialQ={q} />

      {/* Tabel / Daftar Pelanggan */}
      {listResult.items.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-2">
            <p className="text-base font-semibold text-foreground">
              {q
                ? "Pelanggan tidak ditemukan"
                : "Belum ada data pelanggan terdaftar"}
            </p>
            <p className="text-sm text-muted-foreground">
              {q
                ? "Coba kata kunci nama lain atau masukkan nomor WhatsApp dengan awalan 08... maupun 628...."
                : "Data pelanggan otomatis tercatat setiap kali ada pemesanan baru melalui website atau booking manual."}
            </p>
          </div>
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          {/* Desktop Table */}
          <div className="hidden lg:block">
            <Table data-testid="admin-customers-table">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-3">Nama Pelanggan</TableHead>
                  <TableHead className="px-3">Nomor WhatsApp</TableHead>
                  <TableHead className="px-3">Email</TableHead>
                  <TableHead className="px-3">Alamat</TableHead>
                  <TableHead className="px-3 text-right">Booking</TableHead>
                  <TableHead className="px-3 text-right">
                    Belanja Terverifikasi
                  </TableHead>
                  <TableHead className="px-3 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listResult.items.map((customer) => {
                  const waUrl = buildAdminCustomerChatUrl({
                    whatsappNumber: customer.whatsapp_number,
                    customerName: customer.full_name,
                    villaName: listResult.villaName,
                  });

                  return (
                    <TableRow
                      key={customer.id}
                      data-testid="admin-customer-row"
                    >
                      <TableCell className="px-3">
                        <div className="flex flex-col gap-0.5">
                          <Link
                            href={`/admin/pelanggan/${customer.id}`}
                            className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                          >
                            {customer.full_name}
                          </Link>
                          {customer.internal_notes ? (
                            <span className="inline-flex items-center gap-1 text-[0.6875rem] text-muted-foreground">
                              <StickyNoteIcon
                                strokeWidth={1.5}
                                className="size-3 shrink-0"
                              />
                              <span className="max-w-36 truncate">
                                {customer.internal_notes}
                              </span>
                            </span>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm text-foreground tabular-nums">
                            {formatWhatsappDisplay(customer.whatsapp_number)}
                          </span>
                          {waUrl ? (
                            <Button
                              variant="outline"
                              size="xs"
                              render={
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                />
                              }
                              nativeButton={false}
                              aria-label={`Chat WhatsApp ${customer.full_name}`}
                              data-testid={`customer-wa-link-${customer.id}`}
                            >
                              <MessageCircleIcon
                                data-icon="inline-start"
                                strokeWidth={1.5}
                              />
                              WA
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="px-3">
                        <span
                          className="block max-w-36 truncate text-sm text-muted-foreground"
                          title={customer.email ?? undefined}
                        >
                          {customer.email || "—"}
                        </span>
                      </TableCell>

                      <TableCell className="px-3">
                        <span
                          className="block max-w-36 truncate text-sm text-muted-foreground"
                          title={customer.address ?? undefined}
                        >
                          {customer.address || "—"}
                        </span>
                      </TableCell>

                      <TableCell className="px-3 text-right">
                        <Badge variant="secondary" className="tabular-nums">
                          {formatNumberId(customer.booking_count)} pesanan
                        </Badge>
                      </TableCell>

                      <TableCell className="px-3 text-right">
                        <span className="font-semibold text-foreground tabular-nums">
                          {formatRupiah(customer.verified_spend)}
                        </span>
                      </TableCell>

                      <TableCell className="px-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          render={
                            <Link href={`/admin/pelanggan/${customer.id}`} />
                          }
                          nativeButton={false}
                          data-testid={`customer-detail-link-${customer.id}`}
                        >
                          Detail
                          <ArrowRightIcon
                            data-icon="inline-end"
                            strokeWidth={1.5}
                          />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile & Tablet Stacked Cards */}
          <ul className="flex flex-col divide-y divide-border lg:hidden">
            {listResult.items.map((customer) => {
              const waUrl = buildAdminCustomerChatUrl({
                whatsappNumber: customer.whatsapp_number,
                customerName: customer.full_name,
                villaName: listResult.villaName,
              });

              return (
                <li
                  key={customer.id}
                  className="flex flex-col gap-3 p-4"
                  data-testid="admin-customer-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        href={`/admin/pelanggan/${customer.id}`}
                        className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {customer.full_name}
                      </Link>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatWhatsappDisplay(customer.whatsapp_number)}
                      </span>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                      {formatNumberId(customer.booking_count)} pesanan
                    </Badge>
                  </div>

                  {customer.email || customer.address ? (
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                      {customer.email ? (
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <MailIcon
                            strokeWidth={1.5}
                            className="size-3.5 shrink-0"
                          />
                          <span className="truncate">{customer.email}</span>
                        </span>
                      ) : null}
                      {customer.address ? (
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <MapPinIcon
                            strokeWidth={1.5}
                            className="size-3.5 shrink-0"
                          />
                          <span className="truncate">{customer.address}</span>
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                    <div className="flex flex-col">
                      <span className="text-[0.6875rem] text-muted-foreground">
                        Belanja Terverifikasi
                      </span>
                      <span className="text-sm font-semibold text-foreground tabular-nums">
                        {formatRupiah(customer.verified_spend)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {waUrl ? (
                        <Button
                          variant="outline"
                          size="sm"
                          render={
                            <a
                              href={waUrl}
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
                          WhatsApp
                        </Button>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        render={
                          <Link href={`/admin/pelanggan/${customer.id}`} />
                        }
                        nativeButton={false}
                      >
                        Detail
                        <ArrowRightIcon
                          data-icon="inline-end"
                          strokeWidth={1.5}
                        />
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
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
              pelanggan (Halaman {listResult.page} dari {listResult.totalPages})
            </p>

            <div className="flex items-center gap-2">
              {listResult.page > 1 ? (
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <Link
                      href={buildPageHref({ q, page: listResult.page - 1 })}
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
                      href={buildPageHref({ q, page: listResult.page + 1 })}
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
