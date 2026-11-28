"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { updateBookingAdjustmentsAction } from "@/features/booking/admin-actions";
import type { AdminBookingDetail } from "@/features/booking/admin-types";
import { formatRupiah } from "@/lib/format";

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) {
    return 0;
  }
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

interface AdminAdjustmentsCardProps {
  booking: AdminBookingDetail;
}

export function AdminAdjustmentsCard({ booking }: AdminAdjustmentsCardProps) {
  const router = useRouter();
  const serverKey = `${booking.discount_amount}|${booking.discount_reason ?? ""}|${booking.extra_charge_amount}|${booking.extra_charge_note ?? ""}`;
  const [prevServerKey, setPrevServerKey] = useState(serverKey);
  const [discountInput, setDiscountInput] = useState(
    String(booking.discount_amount)
  );
  const [discountReason, setDiscountReason] = useState(
    booking.discount_reason ?? ""
  );
  const [extraChargeInput, setExtraChargeInput] = useState(
    String(booking.extra_charge_amount)
  );
  const [extraChargeNote, setExtraChargeNote] = useState(
    booking.extra_charge_note ?? ""
  );

  if (serverKey !== prevServerKey) {
    setPrevServerKey(serverKey);
    setDiscountInput(String(booking.discount_amount));
    setDiscountReason(booking.discount_reason ?? "");
    setExtraChargeInput(String(booking.extra_charge_amount));
    setExtraChargeNote(booking.extra_charge_note ?? "");
  }

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const isClosed =
    booking.status === "cancelled" || booking.status === "expired";

  const discountAmount = parseRupiahInput(discountInput);
  const extraChargeAmount = parseRupiahInput(extraChargeInput);
  const discountExceedsSubtotal = discountAmount > booking.subtotal_amount;

  const previewTotal =
    booking.subtotal_amount - discountAmount + extraChargeAmount;
  const previewDp = Math.round(
    ((booking.subtotal_amount - Math.min(discountAmount, booking.subtotal_amount)) *
      booking.dp_percentage_snapshot) /
      100
  );
  const netPaid = booking.payment_summary.net_paid_amount;
  const previewRemaining = isClosed ? 0 : Math.max(0, previewTotal - netPaid);
  const previewOverpaid = Math.max(0, netPaid - previewTotal);

  const hasChanges =
    discountAmount !== booking.discount_amount ||
    discountReason.trim() !== (booking.discount_reason ?? "").trim() ||
    extraChargeAmount !== booking.extra_charge_amount ||
    extraChargeNote.trim() !== (booking.extra_charge_note ?? "").trim();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});

    if (discountExceedsSubtotal) {
      setErrorMessage(
        `Diskon tidak boleh melebihi subtotal malam (${formatRupiah(booking.subtotal_amount)}).`
      );
      setFieldErrors({
        discountAmount: [
          `Maksimal diskon adalah ${formatRupiah(booking.subtotal_amount)}.`,
        ],
      });
      return;
    }

    setIsSubmitting(true);

    const result = await updateBookingAdjustmentsAction({
      bookingId: booking.id,
      discountAmount,
      discountReason,
      extraChargeAmount,
      extraChargeNote,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSubmitting(false);
      return;
    }

    setSuccessMessage(
      result.data.overpaid_amount > 0
        ? `Penyesuaian tersimpan. Total baru ${formatRupiah(result.data.total_amount)} — terdapat kelebihan bayar ${formatRupiah(result.data.overpaid_amount)} yang perlu direfund.`
        : `Penyesuaian diskon & biaya tambahan tersimpan. Total tagihan diperbarui menjadi ${formatRupiah(result.data.total_amount)}.`
    );
    setIsSubmitting(false);
    router.refresh();
  }

  return (
    <Card data-testid="admin-adjustments-card">
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <SlidersHorizontalIcon
            strokeWidth={1.5}
            className="size-4 text-primary"
            aria-hidden="true"
          />
          <span>Diskon &amp; Biaya Tambahan</span>
        </CardTitle>
        <CardDescription>
          Sesuaikan diskon negosiasi atau biaya tambahan (extra bed, late
          check-out). Total tagihan, DP minimal, dan sisa pembayaran dihitung
          ulang otomatis.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form
          onSubmit={handleSubmit}
          noValidate
          data-testid="admin-adjustments-form"
          className="flex flex-col gap-4"
        >
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Menyimpan Penyesuaian</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {successMessage ? (
            <Alert data-testid="admin-adjustments-success">
              <CheckCircle2Icon strokeWidth={1.5} className="text-primary" />
              <AlertTitle>Perubahan Disimpan</AlertTitle>
              <AlertDescription>{successMessage}</AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup className="gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                data-invalid={
                  Boolean(fieldErrors.discountAmount) ||
                  discountExceedsSubtotal ||
                  undefined
                }
              >
                <FieldLabel htmlFor="adj-discount-amount">
                  Diskon Negosiasi (Rp)
                </FieldLabel>
                <Input
                  id="adj-discount-amount"
                  type="number"
                  min={0}
                  max={booking.subtotal_amount}
                  step={50000}
                  value={discountInput}
                  onChange={(e) => {
                    setDiscountInput(e.target.value);
                    if (successMessage) setSuccessMessage(null);
                  }}
                  disabled={isClosed || isSubmitting}
                  aria-invalid={
                    Boolean(fieldErrors.discountAmount) ||
                    discountExceedsSubtotal ||
                    undefined
                  }
                  className="tabular-nums"
                />
                {fieldErrors.discountAmount?.[0] ? (
                  <FieldError>{fieldErrors.discountAmount[0]}</FieldError>
                ) : discountExceedsSubtotal ? (
                  <FieldError>
                    Melebihi subtotal malam (
                    {formatRupiah(booking.subtotal_amount)}).
                  </FieldError>
                ) : null}
              </Field>

              <Field>
                <FieldLabel htmlFor="adj-discount-reason">
                  Alasan Diskon
                </FieldLabel>
                <Input
                  id="adj-discount-reason"
                  placeholder="Contoh: Diskon tamu langganan"
                  value={discountReason}
                  onChange={(e) => {
                    setDiscountReason(e.target.value);
                    if (successMessage) setSuccessMessage(null);
                  }}
                  disabled={isClosed || isSubmitting}
                />
              </Field>

              <Field
                data-invalid={
                  Boolean(fieldErrors.extraChargeAmount) || undefined
                }
              >
                <FieldLabel htmlFor="adj-extra-charge-amount">
                  Biaya Tambahan (Rp)
                </FieldLabel>
                <Input
                  id="adj-extra-charge-amount"
                  type="number"
                  min={0}
                  step={50000}
                  value={extraChargeInput}
                  onChange={(e) => {
                    setExtraChargeInput(e.target.value);
                    if (successMessage) setSuccessMessage(null);
                  }}
                  disabled={isClosed || isSubmitting}
                  aria-invalid={
                    Boolean(fieldErrors.extraChargeAmount) || undefined
                  }
                  className="tabular-nums"
                />
                {fieldErrors.extraChargeAmount?.[0] ? (
                  <FieldError>{fieldErrors.extraChargeAmount[0]}</FieldError>
                ) : null}
              </Field>

              <Field>
                <FieldLabel htmlFor="adj-extra-charge-note">
                  Keterangan Biaya Tambahan
                </FieldLabel>
                <Input
                  id="adj-extra-charge-note"
                  placeholder="Contoh: Extra bed 2 unit / late check-out 2 jam"
                  value={extraChargeNote}
                  onChange={(e) => {
                    setExtraChargeNote(e.target.value);
                    if (successMessage) setSuccessMessage(null);
                  }}
                  disabled={isClosed || isSubmitting}
                />
              </Field>
            </div>
          </FieldGroup>

          {/* Ringkasan Estimasi */}
          <div className="flex flex-col gap-1.5 rounded-md border border-border bg-secondary/40 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Subtotal Malam</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatRupiah(booking.subtotal_amount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Diskon</span>
              <span className="font-medium text-status-confirmed-foreground tabular-nums">
                -{formatRupiah(discountAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Biaya Tambahan</span>
              <span className="font-medium text-foreground tabular-nums">
                +{formatRupiah(extraChargeAmount)}
              </span>
            </div>
            <Separator className="my-1" />
            <div className="flex items-center justify-between text-sm font-semibold text-foreground">
              <span>Total Tagihan</span>
              <span
                className="tabular-nums"
                data-testid="adjustments-preview-total"
              >
                {formatRupiah(previewTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Minimal DP ({booking.dp_percentage_snapshot}%)</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatRupiah(previewDp)}
              </span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Sisa Tagihan</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatRupiah(previewRemaining)}
              </span>
            </div>
          </div>

          {!discountExceedsSubtotal && previewOverpaid > 0 ? (
            <Alert variant="warning">
              <AlertTriangleIcon strokeWidth={1.5} />
              <AlertTitle>Kelebihan Bayar Terdeteksi</AlertTitle>
              <AlertDescription className="tabular-nums">
                Dengan penyesuaian ini, pembayaran terverifikasi (
                {formatRupiah(netPaid)}) melebihi total tagihan sebesar{" "}
                <strong>{formatRupiah(previewOverpaid)}</strong> (Perlu Refund).
              </AlertDescription>
            </Alert>
          ) : null}

          {!isClosed ? (
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={
                  isSubmitting || !hasChanges || discountExceedsSubtotal
                }
                data-testid="admin-adjustments-submit"
              >
                {isSubmitting ? (
                  <>
                    <Spinner data-icon="inline-start" />
                    Menyimpan...
                  </>
                ) : (
                  "Simpan Penyesuaian"
                )}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Penyesuaian finansial dikunci karena pesanan berstatus{" "}
              {booking.status === "cancelled" ? "Dibatalkan" : "Kedaluwarsa"}.
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
