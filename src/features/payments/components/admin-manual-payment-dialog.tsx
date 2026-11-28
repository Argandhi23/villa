"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import {
  AlertCircleIcon,
  CheckIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import {
  BookingStatusBadge,
  PAYMENT_TYPE_LABEL,
} from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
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
import { Textarea } from "@/components/ui/textarea";
import { recordManualPaymentAction } from "@/features/payments/admin-actions";
import {
  ADMIN_PAYMENT_METHOD_OPTIONS,
  computeSuggestedManualPayment,
} from "@/features/payments/admin-schemas";
import type { AdminBookingPickerOption } from "@/features/payments/admin-types";
import { formatDateRangeId, formatRupiah } from "@/lib/format";
import type { PaymentType } from "@/types/action";

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) {
    return 0;
  }
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

interface AdminManualPaymentDialogProps {
  bookingOptions: readonly AdminBookingPickerOption[];
  todayIso: string;
}

export function AdminManualPaymentDialog({
  bookingOptions,
  todayIso,
}: AdminManualPaymentDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [bookingSearch, setBookingSearch] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState<string>("");
  const [paymentType, setPaymentType] = useState<PaymentType>("dp");
  const [amountInput, setAmountInput] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("Transfer Bank");
  const [paymentDate, setPaymentDate] = useState(todayIso);
  const [adminNotes, setAdminNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedBooking = useMemo(
    () =>
      bookingOptions.find((option) => option.id === selectedBookingId) ?? null,
    [bookingOptions, selectedBookingId]
  );

  const filteredBookings = useMemo(() => {
    const keyword = bookingSearch.trim().toLowerCase();
    if (!keyword) {
      return bookingOptions.slice(0, 30);
    }
    return bookingOptions
      .filter((option) => {
        return (
          option.booking_code.toLowerCase().includes(keyword) ||
          option.guest_name.toLowerCase().includes(keyword) ||
          option.guest_whatsapp.includes(keyword)
        );
      })
      .slice(0, 30);
  }, [bookingOptions, bookingSearch]);

  const isSelectedClosed =
    selectedBooking !== null &&
    (selectedBooking.status === "cancelled" ||
      selectedBooking.status === "expired");

  function resetForm() {
    setBookingSearch("");
    setSelectedBookingId("");
    setPaymentType("dp");
    setAmountInput("");
    setPaymentMethod("Transfer Bank");
    setPaymentDate(todayIso);
    setAdminNotes("");
    setFormError(null);
    setFieldErrors({});
  }

  function handleSelectBooking(option: AdminBookingPickerOption) {
    setSelectedBookingId(option.id);
    setFormError(null);
    setFieldErrors({});
    const suggestion = computeSuggestedManualPayment(option);
    setPaymentType(suggestion.paymentType);
    setAmountInput(suggestion.amount !== null ? String(suggestion.amount) : "");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!selectedBookingId) {
      setFormError("Silakan pilih pemesanan terlebih dahulu.");
      setFieldErrors({
        bookingId: ["Silakan pilih pemesanan terlebih dahulu."],
      });
      return;
    }

    const amount = parseRupiahInput(amountInput);
    if (amount < 1) {
      setFormError("Nominal pembayaran harus lebih dari Rp 0.");
      setFieldErrors({
        amount: ["Nominal pembayaran harus lebih dari Rp 0."],
      });
      return;
    }

    setIsSubmitting(true);
    const result = await recordManualPaymentAction({
      bookingId: selectedBookingId,
      paymentType,
      amount,
      paymentMethod,
      paymentDate,
      adminNotes,
    });

    if (!result.ok) {
      setFormError(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    setOpen(false);
    resetForm();
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isSubmitting) return;
        setOpen(nextOpen);
        if (nextOpen) {
          resetForm();
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="default"
            data-testid="open-manual-payment-dialog"
          />
        }
      >
        <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
        Catat Pembayaran Manual
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Catat Pembayaran Manual</DialogTitle>
          <DialogDescription>
            Catat DP, pelunasan tunai/transfer, biaya tambahan, atau
            pengembalian dana (refund) sebagai transaksi terverifikasi. Pesanan
            akan otomatis dikonfirmasi apabila total terverifikasi mencapai
            minimal DP.
          </DialogDescription>
        </DialogHeader>

        <form
          id="admin-manual-payment-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          {formError ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Mencatat Pembayaran</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup className="gap-4">
            {/* Pemilih Pemesanan Searchable */}
            <Field data-invalid={Boolean(fieldErrors.bookingId)}>
              <FieldLabel htmlFor="manual-payment-booking-search">
                Pilih Pemesanan
              </FieldLabel>

              <div className="relative">
                <SearchIcon
                  strokeWidth={1.5}
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="manual-payment-booking-search"
                  type="search"
                  placeholder="Cari kode booking atau nama tamu..."
                  value={bookingSearch}
                  onChange={(event) => setBookingSearch(event.target.value)}
                  disabled={isSubmitting}
                  className="pl-9"
                  data-testid="manual-payment-booking-search"
                />
              </div>

              <div
                role="listbox"
                aria-label="Daftar pemesanan"
                className="flex max-h-44 flex-col divide-y divide-border overflow-y-auto rounded-md border border-border bg-background/60"
              >
                {filteredBookings.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                    Tidak ada pemesanan yang cocok dengan pencarian Anda.
                  </p>
                ) : (
                  filteredBookings.map((option) => {
                    const isSelected = option.id === selectedBookingId;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={isSubmitting}
                        onClick={() => handleSelectBooking(option)}
                        data-testid={`manual-booking-option-${option.booking_code}`}
                        className={cn(
                          "flex w-full cursor-pointer items-start justify-between gap-3 px-3 py-2.5 text-left transition-colors duration-150 outline-none focus-visible:bg-secondary",
                          isSelected
                            ? "bg-primary/8 text-foreground"
                            : "hover:bg-secondary/60"
                        )}
                      >
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-foreground tabular-nums">
                              {option.booking_code}
                            </span>
                            <span className="truncate text-xs font-medium text-foreground">
                              {option.guest_name}
                            </span>
                          </div>
                          <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
                            {formatDateRangeId(
                              option.check_in,
                              option.check_out
                            )}{" "}
                            &bull; Total {formatRupiah(option.total_amount)}{" "}
                            &bull; Sisa {formatRupiah(option.remaining_amount)}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <BookingStatusBadge status={option.status} />
                          {isSelected ? (
                            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <CheckIcon
                                strokeWidth={2}
                                className="size-3"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {selectedBooking ? (
                <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs">
                  <div className="flex flex-col">
                    <span className="text-muted-foreground">Minimal DP</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatRupiah(selectedBooking.dp_amount)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-muted-foreground">Terverifikasi</span>
                    <span className="font-semibold text-status-confirmed-foreground tabular-nums">
                      {formatRupiah(selectedBooking.net_paid_amount)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-muted-foreground">
                      {selectedBooking.overpaid_amount > 0
                        ? "Kelebihan Bayar"
                        : "Sisa Tagihan"}
                    </span>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        selectedBooking.overpaid_amount > 0
                          ? "text-status-danger-foreground"
                          : "text-foreground"
                      )}
                    >
                      {formatRupiah(
                        selectedBooking.overpaid_amount > 0
                          ? selectedBooking.overpaid_amount
                          : selectedBooking.remaining_amount
                      )}
                    </span>
                  </div>
                </div>
              ) : null}

              {fieldErrors.bookingId ? (
                <FieldError>{fieldErrors.bookingId[0]}</FieldError>
              ) : null}
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.paymentType)}>
                <FieldLabel htmlFor="manual-payment-type">
                  Jenis Pembayaran
                </FieldLabel>
                <Select
                  value={paymentType}
                  onValueChange={(value) => {
                    if (value) setPaymentType(value as PaymentType);
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    id="manual-payment-type"
                    className="w-full"
                    data-testid="manual-payment-type-select"
                  >
                    <SelectValue>{PAYMENT_TYPE_LABEL[paymentType]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="dp" disabled={isSelectedClosed}>
                        {PAYMENT_TYPE_LABEL.dp}
                      </SelectItem>
                      <SelectItem value="pelunasan" disabled={isSelectedClosed}>
                        {PAYMENT_TYPE_LABEL.pelunasan}
                      </SelectItem>
                      <SelectItem value="tambahan" disabled={isSelectedClosed}>
                        {PAYMENT_TYPE_LABEL.tambahan}
                      </SelectItem>
                      <SelectItem value="refund">
                        {PAYMENT_TYPE_LABEL.refund}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {fieldErrors.paymentType ? (
                  <FieldError>{fieldErrors.paymentType[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.amount)}>
                <FieldLabel htmlFor="manual-payment-amount">
                  Nominal (Rp)
                </FieldLabel>
                <Input
                  id="manual-payment-amount"
                  type="number"
                  min={1}
                  placeholder="Contoh: 1500000"
                  value={amountInput}
                  onChange={(event) => setAmountInput(event.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.amount)}
                  className="tabular-nums"
                  data-testid="manual-payment-amount-input"
                />
                <FieldDescription>
                  {paymentType === "refund"
                    ? "Masukkan nominal positif; refund otomatis mengurangi kas bersih."
                    : "Masukkan bilangan bulat Rupiah lebih dari Rp 0."}
                </FieldDescription>
                {fieldErrors.amount ? (
                  <FieldError>{fieldErrors.amount[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.paymentMethod)}>
                <FieldLabel htmlFor="manual-payment-method">
                  Metode Pembayaran
                </FieldLabel>
                <Select
                  value={paymentMethod}
                  onValueChange={(value) => {
                    if (value) setPaymentMethod(value);
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    id="manual-payment-method"
                    className="w-full"
                    data-testid="manual-payment-method-select"
                  >
                    <SelectValue>{paymentMethod}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {ADMIN_PAYMENT_METHOD_OPTIONS.map((method) => (
                        <SelectItem key={method} value={method}>
                          {method}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {fieldErrors.paymentMethod ? (
                  <FieldError>{fieldErrors.paymentMethod[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.paymentDate)}>
                <FieldLabel htmlFor="manual-payment-date">
                  Tanggal Pembayaran
                </FieldLabel>
                <Input
                  id="manual-payment-date"
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.paymentDate)}
                  className="tabular-nums"
                  data-testid="manual-payment-date-input"
                />
                {fieldErrors.paymentDate ? (
                  <FieldError>{fieldErrors.paymentDate[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <Field data-invalid={Boolean(fieldErrors.adminNotes)}>
              <FieldLabel htmlFor="manual-payment-notes">
                Catatan Pengelola (Opsional)
              </FieldLabel>
              <Textarea
                id="manual-payment-notes"
                rows={2}
                placeholder="Contoh: Pelunasan tunai diterima saat tamu check-in"
                value={adminNotes}
                onChange={(event) => setAdminNotes(event.target.value)}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.adminNotes)}
                data-testid="manual-payment-notes-input"
              />
              {fieldErrors.adminNotes ? (
                <FieldError>{fieldErrors.adminNotes[0]}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter showCloseButton>
          <Button
            type="submit"
            form="admin-manual-payment-form"
            disabled={isSubmitting}
            data-testid="manual-payment-submit"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Menyimpan...
              </>
            ) : (
              "Simpan Pembayaran"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
