"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckIcon,
  XCircleIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { updateBookingStatusAction } from "@/features/booking/admin-actions";
import type { AdminTargetBookingStatus } from "@/features/booking/admin-schemas";
import { formatRupiah } from "@/lib/format";
import type { BookingStatus } from "@/types/action";

interface AdminBookingStatusActionsProps {
  bookingId: string;
  bookingCode: string;
  currentStatus: BookingStatus;
  netPaidAmount: number;
}

export function AdminBookingStatusActions({
  bookingId,
  bookingCode,
  currentStatus,
  netPaidAmount,
}: AdminBookingStatusActionsProps) {
  const router = useRouter();
  const [activeDialog, setActiveDialog] =
    useState<AdminTargetBookingStatus | null>(null);
  const [cancellationReason, setCancellationReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canConfirm =
    currentStatus === "awaiting_payment" ||
    currentStatus === "awaiting_confirmation";
  const canComplete = currentStatus === "confirmed";
  const canCancel =
    currentStatus === "awaiting_payment" ||
    currentStatus === "awaiting_confirmation" ||
    currentStatus === "confirmed";

  if (!canConfirm && !canComplete && !canCancel) {
    return null;
  }

  async function handleConfirmAction() {
    if (!activeDialog) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    const result = await updateBookingStatusAction({
      bookingId,
      targetStatus: activeDialog,
      cancellationReason:
        activeDialog === "cancelled" ? cancellationReason : "",
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setIsSubmitting(false);
      return;
    }

    setActiveDialog(null);
    setCancellationReason("");
    setIsSubmitting(false);
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {canConfirm ? (
          <Button
            type="button"
            variant="default"
            size="sm"
            data-testid="status-action-confirm"
            onClick={() => {
              setErrorMessage(null);
              setActiveDialog("confirmed");
            }}
          >
            <CheckIcon data-icon="inline-start" strokeWidth={1.5} />
            Konfirmasi Manual
          </Button>
        ) : null}

        {canComplete ? (
          <Button
            type="button"
            variant="default"
            size="sm"
            data-testid="status-action-complete"
            onClick={() => {
              setErrorMessage(null);
              setActiveDialog("completed");
            }}
          >
            <CheckCircle2Icon data-icon="inline-start" strokeWidth={1.5} />
            Tandai Selesai
          </Button>
        ) : null}

        {canCancel ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            data-testid="status-action-cancel"
            onClick={() => {
              setErrorMessage(null);
              setActiveDialog("cancelled");
            }}
          >
            <XCircleIcon data-icon="inline-start" strokeWidth={1.5} />
            Batalkan
          </Button>
        ) : null}
      </div>

      {/* Dialog Konfirmasi Manual */}
      <Dialog
        open={activeDialog === "confirmed"}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setActiveDialog(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Pemesanan Secara Manual?</DialogTitle>
            <DialogDescription>
              Pesanan <strong className="tabular-nums">{bookingCode}</strong>{" "}
              akan diubah menjadi <strong>Dikonfirmasi</strong> dan batas waktu
              hold akan dinonaktifkan. Cocok untuk tamu VIP atau pembayaran di
              tempat.
            </DialogDescription>
          </DialogHeader>

          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Memperbarui Status</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter showCloseButton>
            <Button
              type="button"
              disabled={isSubmitting}
              data-testid="confirm-status-submit"
              onClick={handleConfirmAction}
            >
              {isSubmitting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Memproses...
                </>
              ) : (
                "Ya, Konfirmasi Pesanan"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Tandai Selesai */}
      <Dialog
        open={activeDialog === "completed"}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setActiveDialog(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tandai Pemesanan Selesai?</DialogTitle>
            <DialogDescription>
              Pesanan <strong className="tabular-nums">{bookingCode}</strong>{" "}
              akan ditandai <strong>Selesai</strong> setelah masa menginap tamu
              berakhir.
            </DialogDescription>
          </DialogHeader>

          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Memperbarui Status</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter showCloseButton>
            <Button
              type="button"
              disabled={isSubmitting}
              data-testid="complete-status-submit"
              onClick={handleConfirmAction}
            >
              {isSubmitting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Memproses...
                </>
              ) : (
                "Ya, Tandai Selesai"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Batalkan Pesanan */}
      <Dialog
        open={activeDialog === "cancelled"}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setActiveDialog(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan Pemesanan?</DialogTitle>
            <DialogDescription>
              Tanggal menginap pesanan{" "}
              <strong className="tabular-nums">{bookingCode}</strong> akan
              langsung dibuka kembali di kalender publik.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            {netPaidAmount > 0 ? (
              <Alert variant="warning">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Terdapat Kas Terverifikasi</AlertTitle>
                <AlertDescription className="tabular-nums">
                  Pesanan ini memiliki kas terverifikasi sebesar{" "}
                  <strong>{formatRupiah(netPaidAmount)}</strong>. Apabila dana
                  dikembalikan ke tamu, catat transaksi{" "}
                  <strong>Refund</strong> pada bagian Pembayaran agar laporan
                  kas tetap akurat.
                </AlertDescription>
              </Alert>
            ) : null}

            {errorMessage ? (
              <Alert variant="destructive">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Gagal Membatalkan Pesanan</AlertTitle>
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="cancellation-reason-input">
                  Alasan Pembatalan (Opsional)
                </FieldLabel>
                <Textarea
                  id="cancellation-reason-input"
                  rows={3}
                  placeholder="Contoh: Dibatalkan atas permintaan tamu karena perubahan rencana perjalanan"
                  value={cancellationReason}
                  onChange={(e) => setCancellationReason(e.target.value)}
                  disabled={isSubmitting}
                />
                <FieldDescription>
                  Alasan ini akan tampil di detail pesanan dan dapat dipakai
                  langsung di template WhatsApp Pembatalan.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </div>

          <DialogFooter showCloseButton>
            <Button
              type="button"
              variant="destructive"
              disabled={isSubmitting}
              data-testid="cancel-status-submit"
              onClick={handleConfirmAction}
            >
              {isSubmitting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Membatalkan...
                </>
              ) : (
                "Ya, Batalkan Pesanan"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
