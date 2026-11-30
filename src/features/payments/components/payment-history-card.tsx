"use client";

import { useState } from "react";
import Image from "next/image";
import {
  AlertCircleIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileTextIcon,
  ReceiptTextIcon,
} from "lucide-react";
import {
  PaymentStatusBadge,
  PAYMENT_TYPE_LABEL,
} from "@/components/shared/status-badge";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateId, formatDateTimeWib, formatRupiah } from "@/lib/format";
import type { GuestPaymentItem } from "@/features/payments/types";

interface PaymentHistoryCardProps {
  payments: readonly GuestPaymentItem[];
  timeZone: string;
}

export function PaymentHistoryCard({
  payments,
  timeZone,
}: PaymentHistoryCardProps) {
  const [previewPayment, setPreviewPayment] = useState<GuestPaymentItem | null>(
    null
  );

  return (
    <>
      <Card className="rounded-2xl">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <ReceiptTextIcon
              strokeWidth={1.5}
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>Riwayat Pembayaran &amp; Bukti</span>
          </CardTitle>
          <CardDescription>
            Status verifikasi pembayaran yang telah tercatat pada pesanan Anda.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {payments.length === 0 ? (
            <div className="flex flex-col gap-1.5 rounded-md border border-dashed border-border bg-background/60 px-4 py-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Belum ada bukti pembayaran yang diunggah
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Setelah Anda mengunggah bukti transfer DP atau pelunasan, status
                verifikasinya akan tampil di sini.
              </p>
            </div>
          ) : (
            <ul
              data-testid="payment-history-list"
              className="flex flex-col divide-y divide-border"
            >
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  data-testid="payment-history-item"
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {PAYMENT_TYPE_LABEL[payment.payment_type]}
                        </span>
                        <PaymentStatusBadge status={payment.status} />
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {payment.payment_method} &bull;{" "}
                        {formatDateId(payment.payment_date, {
                          shortMonth: true,
                        })}{" "}
                        &bull; Dicatat{" "}
                        {formatDateTimeWib(payment.created_at, timeZone)}
                      </p>
                    </div>

                    <span
                      className={
                        payment.payment_type === "refund"
                          ? "text-base font-semibold text-status-danger-foreground tabular-nums"
                          : "text-base font-semibold text-foreground tabular-nums"
                      }
                    >
                      {payment.payment_type === "refund" ? "-" : ""}
                      {formatRupiah(payment.amount)}
                    </span>
                  </div>

                  {payment.sender_note ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Catatan pengirim:{" "}
                      <span className="text-foreground">
                        {payment.sender_note}
                      </span>
                    </p>
                  ) : null}

                  {payment.status === "rejected" && payment.rejection_reason ? (
                    <Alert
                      variant="destructive"
                      data-testid="payment-rejection-reason"
                    >
                      <AlertCircleIcon strokeWidth={1.5} />
                      <AlertTitle>Bukti Pembayaran Ditolak</AlertTitle>
                      <AlertDescription>
                        {payment.rejection_reason}
                      </AlertDescription>
                    </Alert>
                  ) : null}

                  {payment.has_proof && payment.proof_signed_url ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-secondary/40 p-2.5">
                      <div className="flex items-center gap-3">
                        {payment.proof_is_pdf ? (
                          <span className="flex size-12 shrink-0 items-center justify-center rounded-md border border-border bg-card text-primary">
                            <FileTextIcon strokeWidth={1.5} className="size-5" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewPayment(payment)}
                            className="relative size-12 shrink-0 overflow-hidden rounded-md border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label="Perbesar pratinjau bukti transfer"
                          >
                            <Image
                              src={payment.proof_signed_url}
                              alt={`Bukti ${PAYMENT_TYPE_LABEL[payment.payment_type]}`}
                              fill
                              unoptimized
                              sizes="48px"
                              className="object-cover"
                            />
                          </button>
                        )}

                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-medium text-foreground">
                            {payment.proof_is_pdf
                              ? "Dokumen Bukti Transfer (PDF)"
                              : "Foto Bukti Transfer"}
                          </span>
                          <span className="text-[0.6875rem] text-muted-foreground">
                            Tautan privat aman (berlaku 10 menit)
                          </span>
                        </div>
                      </div>

                      {payment.proof_is_pdf ? (
                        <Button
                          variant="outline"
                          size="xs"
                          render={
                            <a
                              href={payment.proof_signed_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="payment-proof-signed-link"
                            />
                          }
                          nativeButton={false}
                        >
                          <ExternalLinkIcon
                            data-icon="inline-start"
                            strokeWidth={1.5}
                          />
                          Buka PDF
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          data-testid="payment-proof-preview-button"
                          onClick={() => setPreviewPayment(payment)}
                        >
                          <EyeIcon data-icon="inline-start" strokeWidth={1.5} />
                          Lihat Bukti
                        </Button>
                      )}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={previewPayment !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewPayment(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pratinjau Bukti Pembayaran</DialogTitle>
            <DialogDescription className="tabular-nums">
              {previewPayment
                ? `${PAYMENT_TYPE_LABEL[previewPayment.payment_type]} • ${formatRupiah(previewPayment.amount)} • ${previewPayment.payment_method}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {previewPayment?.proof_signed_url ? (
            <div className="relative flex max-h-[70vh] w-full items-center justify-center overflow-auto rounded-md border border-border bg-secondary/40 p-2">
              <Image
                src={previewPayment.proof_signed_url}
                alt="Pratinjau penuh bukti transfer"
                width={1200}
                height={1200}
                unoptimized
                data-testid="payment-proof-dialog-image"
                className="h-auto max-h-[65vh] w-auto max-w-full rounded-sm object-contain"
              />
            </div>
          ) : null}

          <DialogFooter showCloseButton>
            {previewPayment?.proof_signed_url ? (
              <Button
                variant="outline"
                render={
                  <a
                    href={previewPayment.proof_signed_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="payment-proof-open-tab"
                  />
                }
                nativeButton={false}
              >
                <ExternalLinkIcon data-icon="inline-start" strokeWidth={1.5} />
                Buka di Tab Baru
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
