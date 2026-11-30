"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { RotateCcwIcon, SearchIcon } from "lucide-react";
import {
  PAYMENT_STATUS_META,
  PAYMENT_TYPE_LABEL,
} from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  ADMIN_PAYMENT_STATUS_OPTIONS,
  ADMIN_PAYMENT_TYPE_OPTIONS,
  buildAdminPaymentHref,
} from "@/features/payments/admin-schemas";
import { formatNumberId } from "@/lib/format";
import type { PaymentStatus, PaymentType } from "@/types/action";

interface AdminPaymentFiltersProps {
  initialQ: string;
  initialStatus: PaymentStatus | "all";
  initialPaymentType: PaymentType | "all";
  initialPaymentMethod: string;
  initialFrom: string;
  initialTo: string;
  availableMethods: readonly string[];
  pendingVerificationCount: number;
}

export function AdminPaymentFilters({
  initialQ,
  initialStatus,
  initialPaymentType,
  initialPaymentMethod,
  initialFrom,
  initialTo,
  availableMethods,
  pendingVerificationCount,
}: AdminPaymentFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [prevInitialStatus, setPrevInitialStatus] = useState(initialStatus);
  const [activeStatus, setActiveStatus] = useState<PaymentStatus | "all">(
    initialStatus
  );
  if (initialStatus !== prevInitialStatus) {
    setPrevInitialStatus(initialStatus);
    setActiveStatus(initialStatus);
  }

  const [q, setQ] = useState(initialQ);
  const [paymentType, setPaymentType] = useState<PaymentType | "all">(
    initialPaymentType
  );
  const [paymentMethod, setPaymentMethod] = useState<string>(
    initialPaymentMethod
  );
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);

  function pushFilters(next: {
    q: string;
    status: PaymentStatus | "all";
    paymentType: PaymentType | "all";
    paymentMethod: string;
    from: string;
    to: string;
  }) {
    setActiveStatus(next.status);
    const href = buildAdminPaymentHref({
      q: next.q,
      status: next.status,
      paymentType: next.paymentType,
      paymentMethod: next.paymentMethod,
      from: next.from,
      to: next.to,
      page: 1,
    });
    startTransition(() => {
      router.push(href);
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    pushFilters({
      q,
      status: activeStatus,
      paymentType,
      paymentMethod,
      from,
      to,
    });
  }

  function handleReset() {
    setQ("");
    setPaymentType("all");
    setPaymentMethod("all");
    setFrom("");
    setTo("");
    setActiveStatus("all");
    startTransition(() => {
      router.push("/admin/pembayaran");
    });
  }

  const hasActiveFilters =
    Boolean(initialQ) ||
    initialStatus !== "all" ||
    initialPaymentType !== "all" ||
    initialPaymentMethod !== "all" ||
    Boolean(initialFrom) ||
    Boolean(initialTo);

  const selectedTypeLabel =
    paymentType === "all" ? "Semua Jenis" : PAYMENT_TYPE_LABEL[paymentType];

  const selectedMethodLabel =
    paymentMethod === "all" ? "Semua Metode" : paymentMethod;

  return (
    <div
      data-testid="admin-payment-filters"
      aria-busy={isPending || undefined}
      className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
    >
      {/* Quick Filter Status */}
      <div
        role="group"
        aria-label="Filter status pembayaran"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() =>
            pushFilters({
              q,
              status: "all",
              paymentType,
              paymentMethod,
              from,
              to,
            })
          }
          aria-pressed={activeStatus === "all"}
          data-testid="filter-payment-status-all"
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeStatus === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          Semua Status
        </button>

        {ADMIN_PAYMENT_STATUS_OPTIONS.map((statusOption) => {
          const isActive = activeStatus === statusOption;
          const showPendingCount =
            statusOption === "pending_verification" &&
            pendingVerificationCount > 0;

          return (
            <button
              key={statusOption}
              type="button"
              onClick={() =>
                pushFilters({
                  q,
                  status: statusOption,
                  paymentType,
                  paymentMethod,
                  from,
                  to,
                })
              }
              aria-pressed={isActive}
              data-testid={`filter-payment-status-${statusOption}`}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <span>{PAYMENT_STATUS_META[statusOption].label}</span>
              {showPendingCount ? (
                <Badge
                  variant={isActive ? "secondary" : "pending"}
                  className="h-4 px-1.5 text-[0.625rem] tabular-nums"
                >
                  {formatNumberId(pendingVerificationCount)}
                </Badge>
              ) : null}
            </button>
          );
        })}

        {isPending ? (
          <span className="ml-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Spinner className="size-3.5" />
            Memuat...
          </span>
        ) : null}
      </div>

      {/* Form Filter Lanjutan */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 md:grid-cols-6 xl:grid-cols-12 xl:items-end"
      >
        <Field className="gap-1 md:col-span-6 xl:col-span-4">
          <FieldLabel
            htmlFor="admin-payment-search"
            className="text-xs font-medium text-muted-foreground"
          >
            Cari Kode Booking / Nama Tamu
          </FieldLabel>
          <div className="relative">
            <SearchIcon
              strokeWidth={1.5}
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="admin-payment-search"
              type="search"
              placeholder="VPR-2611 atau nama tamu..."
              value={q}
              onChange={(event) => setQ(event.target.value)}
              className="pl-9"
            />
          </div>
        </Field>

        <Field className="gap-1 md:col-span-3 xl:col-span-2">
          <FieldLabel
            htmlFor="admin-payment-type-filter"
            className="text-xs font-medium text-muted-foreground"
          >
            Jenis Pembayaran
          </FieldLabel>
          <Select
            value={paymentType}
            onValueChange={(value) => {
              if (value) setPaymentType(value as PaymentType | "all");
            }}
          >
            <SelectTrigger id="admin-payment-type-filter" className="w-full">
              <SelectValue>{selectedTypeLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">Semua Jenis</SelectItem>
                {ADMIN_PAYMENT_TYPE_OPTIONS.map((typeOption) => (
                  <SelectItem key={typeOption} value={typeOption}>
                    {PAYMENT_TYPE_LABEL[typeOption]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field className="gap-1 md:col-span-3 xl:col-span-2">
          <FieldLabel
            htmlFor="admin-payment-method-filter"
            className="text-xs font-medium text-muted-foreground"
          >
            Metode
          </FieldLabel>
          <Select
            value={paymentMethod}
            onValueChange={(value) => {
              if (value) setPaymentMethod(value);
            }}
          >
            <SelectTrigger id="admin-payment-method-filter" className="w-full">
              <SelectValue>{selectedMethodLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">Semua Metode</SelectItem>
                {availableMethods.map((method) => (
                  <SelectItem key={method} value={method}>
                    {method}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field className="gap-1 md:col-span-3 xl:col-span-2">
          <FieldLabel
            htmlFor="admin-payment-from"
            className="text-xs font-medium text-muted-foreground"
          >
            Tanggal Bayar Dari
          </FieldLabel>
          <Input
            id="admin-payment-from"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="tabular-nums"
          />
        </Field>

        <Field className="gap-1 md:col-span-3 xl:col-span-2">
          <FieldLabel
            htmlFor="admin-payment-to"
            className="text-xs font-medium text-muted-foreground"
          >
            Tanggal Bayar Sampai
          </FieldLabel>
          <Input
            id="admin-payment-to"
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="tabular-nums"
          />
        </Field>

        <div className="flex items-center gap-2 md:col-span-6 md:justify-end xl:col-span-12 xl:justify-end">
          <Button
            type="submit"
            variant="default"
            className="flex-1 md:flex-none"
            data-testid="payment-filter-submit"
          >
            Terapkan
          </Button>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              aria-label="Reset semua filter pembayaran"
              data-testid="payment-filter-reset"
            >
              <RotateCcwIcon data-icon="inline-start" strokeWidth={1.5} />
              Reset
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
