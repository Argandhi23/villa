"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CalendarRangeIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  addDaysIso,
  diffDaysIso,
} from "@/features/availability/calendar-utils";
import { rescheduleBookingAction } from "@/features/booking/admin-actions";
import type { AdminBookingDetail } from "@/features/booking/admin-types";
import { formatDateRangeId, formatRupiah } from "@/lib/format";
import { calculateBookingPricing } from "@/lib/pricing";

interface AdminRescheduleDialogProps {
  booking: AdminBookingDetail;
}

export function AdminRescheduleDialog({ booking }: AdminRescheduleDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [newCheckIn, setNewCheckIn] = useState(booking.check_in);
  const [newCheckOut, setNewCheckOut] = useState(booking.check_out);
  const [recalculatePrice, setRecalculatePrice] = useState(true);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const isEligible =
    booking.status === "awaiting_payment" ||
    booking.status === "awaiting_confirmation" ||
    booking.status === "confirmed";

  const preview = useMemo(() => {
    try {
      const nights = diffDaysIso(newCheckIn, newCheckOut);
      if (!Number.isFinite(nights) || nights < 1) {
        return {
          ok: false as const,
          error: "Tanggal check-out baru harus setelah tanggal check-in baru.",
        };
      }

      if (!recalculatePrice) {
        const netPaid = booking.payment_summary.net_paid_amount;
        const overpaid = Math.max(0, netPaid - booking.total_amount);
        return {
          ok: true as const,
          nightsCount: nights,
          subtotalAmount: booking.subtotal_amount,
          totalAmount: booking.total_amount,
          dpAmount: booking.dp_amount,
          overpaidAmount: overpaid,
          discountExceedsSubtotal: false,
        };
      }

      const base = calculateBookingPricing({
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        weekdayPrice: booking.villa.weekday_price,
        weekendPrice: booking.villa.weekend_price,
        weekendNights: booking.villa.weekend_nights,
        specialRates: booking.special_rates,
        dpPercentage: booking.dp_percentage_snapshot,
        discountAmount: 0,
        extraChargeAmount: booking.extra_charge_amount,
      });

      if (booking.discount_amount > base.subtotal_amount) {
        return {
          ok: true as const,
          nightsCount: base.nights_count,
          subtotalAmount: base.subtotal_amount,
          totalAmount: base.total_amount,
          dpAmount: base.dp_amount,
          overpaidAmount: 0,
          discountExceedsSubtotal: true,
        };
      }

      const recalculated = calculateBookingPricing({
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        weekdayPrice: booking.villa.weekday_price,
        weekendPrice: booking.villa.weekend_price,
        weekendNights: booking.villa.weekend_nights,
        specialRates: booking.special_rates,
        dpPercentage: booking.dp_percentage_snapshot,
        discountAmount: booking.discount_amount,
        extraChargeAmount: booking.extra_charge_amount,
      });

      const netPaid = booking.payment_summary.net_paid_amount;
      const overpaid = Math.max(0, netPaid - recalculated.total_amount);

      return {
        ok: true as const,
        nightsCount: recalculated.nights_count,
        subtotalAmount: recalculated.subtotal_amount,
        totalAmount: recalculated.total_amount,
        dpAmount: recalculated.dp_amount,
        overpaidAmount: overpaid,
        discountExceedsSubtotal: false,
      };
    } catch (error) {
      return {
        ok: false as const,
        error:
          error instanceof Error
            ? error.message
            : "Rentang tanggal baru belum valid.",
      };
    }
  }, [
    booking.discount_amount,
    booking.dp_amount,
    booking.dp_percentage_snapshot,
    booking.extra_charge_amount,
    booking.payment_summary.net_paid_amount,
    booking.special_rates,
    booking.subtotal_amount,
    booking.total_amount,
    booking.villa.weekday_price,
    booking.villa.weekend_nights,
    booking.villa.weekend_price,
    newCheckIn,
    newCheckOut,
    recalculatePrice,
  ]);

  if (!isEligible) {
    return null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    if (!preview.ok) {
      setErrorMessage(preview.error);
      return;
    }

    if (preview.discountExceedsSubtotal) {
      setErrorMessage(
        `Diskon saat ini (${formatRupiah(booking.discount_amount)}) melebihi subtotal jadwal baru (${formatRupiah(preview.subtotalAmount)}). Sesuaikan diskon terlebih dahulu atau matikan hitung ulang tarif.`
      );
      return;
    }

    setIsSubmitting(true);

    const result = await rescheduleBookingAction({
      bookingId: booking.id,
      newCheckIn,
      newCheckOut,
      recalculatePrice,
      reason,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSubmitting(false);
      return;
    }

    setOpen(false);
    setReason("");
    setIsSubmitting(false);
    router.refresh();
  }

  const priceDelta = preview.ok ? preview.totalAmount - booking.total_amount : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setNewCheckIn(booking.check_in);
          setNewCheckOut(booking.check_out);
          setRecalculatePrice(true);
          setErrorMessage(null);
          setFieldErrors({});
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="open-reschedule-dialog"
          />
        }
      >
        <CalendarRangeIcon data-icon="inline-start" strokeWidth={1.5} />
        Ubah Jadwal
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ubah Jadwal Menginap (Reschedule)</DialogTitle>
          <DialogDescription>
            Jadwal saat ini:{" "}
            <strong className="text-foreground tabular-nums">
              {formatDateRangeId(booking.check_in, booking.check_out)} (
              {booking.nights_count} malam)
            </strong>
            . Sistem akan memeriksa bentrok terhadap pesanan lain dan tanggal
            blokir secara atomik.
          </DialogDescription>
        </DialogHeader>

        <form
          id="reschedule-booking-form"
          onSubmit={handleSubmit}
          noValidate
          data-testid="reschedule-booking-form"
          className="flex flex-col gap-4"
        >
          {errorMessage ? (
            <Alert variant="destructive" data-testid="reschedule-error-alert">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Jadwal Tidak Dapat Diubah</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup className="gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                data-invalid={Boolean(fieldErrors.newCheckIn) || undefined}
              >
                <FieldLabel htmlFor="reschedule-check-in">
                  Check-in Baru
                </FieldLabel>
                <Input
                  id="reschedule-check-in"
                  type="date"
                  value={newCheckIn}
                  onChange={(e) => {
                    const nextIn = e.target.value;
                    setNewCheckIn(nextIn);
                    if (nextIn && newCheckOut && newCheckOut <= nextIn) {
                      setNewCheckOut(addDaysIso(nextIn, 1));
                    }
                  }}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.newCheckIn) || undefined}
                  className="tabular-nums"
                />
                {fieldErrors.newCheckIn?.[0] ? (
                  <FieldError>{fieldErrors.newCheckIn[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors.newCheckOut) || undefined}
              >
                <FieldLabel htmlFor="reschedule-check-out">
                  Check-out Baru
                </FieldLabel>
                <Input
                  id="reschedule-check-out"
                  type="date"
                  min={newCheckIn ? addDaysIso(newCheckIn, 1) : undefined}
                  value={newCheckOut}
                  onChange={(e) => setNewCheckOut(e.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.newCheckOut) || undefined}
                  className="tabular-nums"
                />
                {fieldErrors.newCheckOut?.[0] ? (
                  <FieldError>{fieldErrors.newCheckOut[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <Field orientation="horizontal">
              <Checkbox
                id="reschedule-recalculate"
                checked={recalculatePrice}
                onCheckedChange={(checked) =>
                  setRecalculatePrice(checked === true)
                }
                disabled={isSubmitting}
              />
              <FieldContent>
                <FieldLabel
                  htmlFor="reschedule-recalculate"
                  className="cursor-pointer font-medium"
                >
                  Hitung ulang tarif sesuai tanggal baru
                </FieldLabel>
                <FieldDescription>
                  Nonaktifkan jika pengelola ingin mempertahankan tarif total
                  dan rincian malam yang lama.
                </FieldDescription>
              </FieldContent>
            </Field>

            <Field>
              <FieldLabel htmlFor="reschedule-reason">
                Alasan Perubahan Jadwal (Opsional)
              </FieldLabel>
              <Textarea
                id="reschedule-reason"
                rows={2}
                placeholder="Contoh: Tamu menggeser jadwal karena agenda keluarga"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
              />
              <FieldDescription>
                Riwayat reschedule akan otomatis dicatat pada Catatan Internal
                pesanan.
              </FieldDescription>
            </Field>
          </FieldGroup>

          {/* Ringkasan Dampak Finansial */}
          {preview.ok ? (
            <div className="flex flex-col gap-3">
              {preview.discountExceedsSubtotal ? (
                <Alert variant="destructive">
                  <AlertCircleIcon strokeWidth={1.5} />
                  <AlertTitle>Diskon Melebihi Subtotal Baru</AlertTitle>
                  <AlertDescription className="tabular-nums">
                    Diskon saat ini ({formatRupiah(booking.discount_amount)})
                    lebih besar daripada subtotal jadwal baru (
                    {formatRupiah(preview.subtotalAmount)}). Kurangi diskon
                    terlebih dahulu atau nonaktifkan opsi hitung ulang tarif.
                  </AlertDescription>
                </Alert>
              ) : null}

              {!preview.discountExceedsSubtotal && preview.overpaidAmount > 0 ? (
                <Alert
                  variant="warning"
                  data-testid="reschedule-overpaid-preview"
                >
                  <AlertTriangleIcon strokeWidth={1.5} />
                  <AlertTitle>Peringatan: Perlu Refund</AlertTitle>
                  <AlertDescription className="tabular-nums">
                    Pembayaran terverifikasi saat ini (
                    <strong>
                      {formatRupiah(booking.payment_summary.net_paid_amount)}
                    </strong>
                    ) melebihi total tagihan jadwal baru (
                    <strong>{formatRupiah(preview.totalAmount)}</strong>).
                    Kelebihan bayar sebesar{" "}
                    <strong>{formatRupiah(preview.overpaidAmount)}</strong>{" "}
                    perlu dikembalikan ke tamu.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-col gap-1.5 rounded-md border border-border bg-secondary/50 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Durasi Baru</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {preview.nightsCount} malam
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Total Tagihan Lama
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {formatRupiah(booking.total_amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm font-semibold text-foreground">
                  <span>Total Tagihan Baru</span>
                  <span className="tabular-nums">
                    {formatRupiah(preview.totalAmount)}
                  </span>
                </div>
                {priceDelta !== 0 ? (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Selisih</span>
                    <span
                      className={
                        priceDelta > 0
                          ? "font-medium text-foreground tabular-nums"
                          : "font-medium text-status-confirmed-foreground tabular-nums"
                      }
                    >
                      {priceDelta > 0 ? "+" : ""}
                      {formatRupiah(priceDelta)}
                    </span>
                  </div>
                ) : null}
                <Separator className="my-1" />
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Kas Terverifikasi Saat Ini
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatRupiah(booking.payment_summary.net_paid_amount)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-status-danger-foreground">
              {preview.error}
            </p>
          )}
        </form>

        <DialogFooter showCloseButton>
          <Button
            type="submit"
            form="reschedule-booking-form"
            disabled={
              isSubmitting ||
              !preview.ok ||
              preview.discountExceedsSubtotal
            }
            data-testid="reschedule-submit-button"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Memeriksa &amp; Menyimpan...
              </>
            ) : (
              "Simpan Perubahan Jadwal"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
