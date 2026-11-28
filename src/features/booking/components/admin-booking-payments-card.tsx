"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CheckIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileTextIcon,
  PlusIcon,
  ReceiptTextIcon,
  XIcon,
} from "lucide-react";
import {
  PAYMENT_TYPE_LABEL,
  PaymentStatusBadge,
} from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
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
import {
  recordAdminPaymentAction,
  rejectPaymentAction,
  verifyPaymentAction,
} from "@/features/booking/admin-actions";
import { PAYMENT_METHOD_OPTIONS } from "@/features/booking/admin-schemas";
import type {
  AdminBookingDetail,
  AdminBookingPaymentItem,
} from "@/features/booking/admin-types";
import { formatDateId, formatDateTimeWib, formatRupiah } from "@/lib/format";
import type { PaymentType } from "@/types/action";

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) {
    return 0;
  }
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

interface AdminBookingPaymentsCardProps {
  booking: AdminBookingDetail;
}

export function AdminBookingPaymentsCard({
  booking,
}: AdminBookingPaymentsCardProps) {
  const router = useRouter();
  const [previewPayment, setPreviewPayment] =
    useState<AdminBookingPaymentItem | null>(null);

  // State Verifikasi Bukti
  const [verifyTarget, setVerifyTarget] =
    useState<AdminBookingPaymentItem | null>(null);
  const [verifyAmountInput, setVerifyAmountInput] = useState("");
  const [verifyMethod, setVerifyMethod] = useState("Transfer Bank");
  const [verifyNotes, setVerifyNotes] = useState("");
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // State Tolak Bukti
  const [rejectTarget, setRejectTarget] =
    useState<AdminBookingPaymentItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);

  // State Catat Pembayaran / Refund Manual
  const [recordOpen, setRecordOpen] = useState(false);
  const [recordType, setRecordType] = useState<PaymentType>("pelunasan");
  const [recordAmountInput, setRecordAmountInput] = useState("");
  const [recordMethod, setRecordMethod] = useState("Transfer Bank");
  const [recordDate, setRecordDate] = useState(booking.today_iso);
  const [recordNotes, setRecordNotes] = useState("");
  const [recordError, setRecordError] = useState<string | null>(null);
  const [recordFieldErrors, setRecordFieldErrors] = useState<
    Record<string, string[]>
  >({});
  const [isRecording, setIsRecording] = useState(false);

  const isClosed =
    booking.status === "cancelled" || booking.status === "expired";
  const canRecordInflow = !isClosed;
  const canRecordRefund = booking.payment_summary.net_paid_amount > 0;
  const canRecordAny = canRecordInflow || canRecordRefund;

  function openVerifyDialog(payment: AdminBookingPaymentItem) {
    setVerifyTarget(payment);
    setVerifyAmountInput(String(payment.amount));
    setVerifyMethod(payment.payment_method || "Transfer Bank");
    setVerifyNotes(payment.admin_notes ?? "");
    setVerifyError(null);
  }

  function openRejectDialog(payment: AdminBookingPaymentItem) {
    setRejectTarget(payment);
    setRejectReason("");
    setRejectError(null);
  }

  function openRecordDialog() {
    setRecordError(null);
    setRecordFieldErrors({});
    setRecordDate(booking.today_iso);
    setRecordMethod("Transfer Bank");
    setRecordNotes("");

    if (booking.payment_summary.overpaid_amount > 0) {
      setRecordType("refund");
      setRecordAmountInput(String(booking.payment_summary.overpaid_amount));
    } else if (!canRecordInflow && canRecordRefund) {
      setRecordType("refund");
      setRecordAmountInput(String(booking.payment_summary.net_paid_amount));
    } else if (booking.payment_summary.net_paid_amount < booking.dp_amount) {
      setRecordType("dp");
      setRecordAmountInput(
        String(
          Math.max(
            0,
            booking.dp_amount - booking.payment_summary.net_paid_amount
          )
        )
      );
    } else if (booking.payment_summary.remaining_amount > 0) {
      setRecordType("pelunasan");
      setRecordAmountInput(String(booking.payment_summary.remaining_amount));
    } else {
      setRecordType("tambahan");
      setRecordAmountInput("");
    }

    setRecordOpen(true);
  }

  async function handleVerifySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verifyTarget) return;

    setVerifyError(null);
    const amount = parseRupiahInput(verifyAmountInput);
    if (amount < 1) {
      setVerifyError("Nominal terverifikasi harus lebih dari Rp 0.");
      return;
    }

    setIsVerifying(true);
    const result = await verifyPaymentAction({
      paymentId: verifyTarget.id,
      bookingId: booking.id,
      verifiedAmount: amount,
      paymentMethod: verifyMethod,
      adminNotes: verifyNotes,
    });

    if (!result.ok) {
      setVerifyError(result.message);
      setIsVerifying(false);
      return;
    }

    setVerifyTarget(null);
    setIsVerifying(false);
    router.refresh();
  }

  async function handleRejectSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejectTarget) return;

    setRejectError(null);
    if (rejectReason.trim().length < 3) {
      setRejectError("Alasan penolakan wajib diisi minimal 3 karakter.");
      return;
    }

    setIsRejecting(true);
    const result = await rejectPaymentAction({
      paymentId: rejectTarget.id,
      bookingId: booking.id,
      rejectionReason: rejectReason.trim(),
    });

    if (!result.ok) {
      setRejectError(result.message);
      setIsRejecting(false);
      return;
    }

    setRejectTarget(null);
    setRejectReason("");
    setIsRejecting(false);
    router.refresh();
  }

  async function handleRecordSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRecordError(null);
    setRecordFieldErrors({});

    const amount = parseRupiahInput(recordAmountInput);
    if (amount < 1) {
      setRecordError("Nominal pembayaran harus lebih dari Rp 0.");
      setRecordFieldErrors({
        amount: ["Nominal pembayaran harus lebih dari Rp 0."],
      });
      return;
    }

    setIsRecording(true);
    const result = await recordAdminPaymentAction({
      bookingId: booking.id,
      paymentType: recordType,
      amount,
      paymentMethod: recordMethod,
      paymentDate: recordDate,
      adminNotes: recordNotes,
    });

    if (!result.ok) {
      setRecordError(result.message);
      setRecordFieldErrors(result.fieldErrors ?? {});
      setIsRecording(false);
      return;
    }

    setRecordOpen(false);
    setIsRecording(false);
    router.refresh();
  }

  return (
    <>
      <Card id="pembayaran" data-testid="admin-payments-card">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <ReceiptTextIcon
              strokeWidth={1.5}
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>Pembayaran &amp; Verifikasi Bukti</span>
          </CardTitle>
          <CardDescription>
            Periksa bukti transfer tamu via tautan privat, verifikasi atau tolak
            bukti, serta catat pelunasan atau refund manual.
          </CardDescription>
          {canRecordAny ? (
            <CardAction>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="open-record-payment-dialog"
                onClick={openRecordDialog}
              >
                <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
                Catat Pembayaran
              </Button>
            </CardAction>
          ) : null}
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {/* Ringkasan Kas Pesanan */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-0.5 rounded-md border border-border bg-background/60 px-3.5 py-2.5">
              <span className="text-xs text-muted-foreground">
                Total Tagihan
              </span>
              <span className="text-sm font-semibold text-foreground tabular-nums">
                {formatRupiah(booking.total_amount)}
              </span>
            </div>

            <div className="flex flex-col gap-0.5 rounded-md border border-border bg-background/60 px-3.5 py-2.5">
              <span className="text-xs text-muted-foreground">
                Terverifikasi Bersih
              </span>
              <span className="text-sm font-semibold text-status-confirmed-foreground tabular-nums">
                {formatRupiah(booking.payment_summary.net_paid_amount)}
              </span>
            </div>

            {booking.payment_summary.overpaid_amount > 0 ? (
              <div className="flex flex-col gap-0.5 rounded-md border border-status-danger-border bg-status-danger/60 px-3.5 py-2.5">
                <span className="text-xs text-status-danger-foreground">
                  Kelebihan Bayar (Perlu Refund)
                </span>
                <span
                  className="text-sm font-semibold text-status-danger-foreground tabular-nums"
                  data-testid="payments-overpaid-amount"
                >
                  {formatRupiah(booking.payment_summary.overpaid_amount)}
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-0.5 rounded-md border border-border bg-background/60 px-3.5 py-2.5">
                <span className="text-xs text-muted-foreground">
                  Sisa Tagihan
                </span>
                <span
                  className="text-sm font-semibold text-foreground tabular-nums"
                  data-testid="payments-remaining-amount"
                >
                  {formatRupiah(booking.payment_summary.remaining_amount)}
                </span>
              </div>
            )}
          </div>

          {/* Daftar Riwayat Pembayaran */}
          {booking.payments.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 rounded-md border border-dashed border-border bg-background/60 px-4 py-7 text-center">
              <p className="text-sm font-medium text-foreground">
                Belum ada transaksi pembayaran tercatat
              </p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                Bukti transfer yang diunggah tamu di halaman Cek Pesanan atau
                pembayaran manual dari pengelola akan muncul di sini.
              </p>
            </div>
          ) : (
            <ul
              data-testid="admin-payments-list"
              className="flex flex-col divide-y divide-border"
            >
              {booking.payments.map((payment) => (
                <li
                  key={payment.id}
                  data-testid="admin-payment-item"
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
                        {payment.payment_method} &bull; Tanggal bayar{" "}
                        {formatDateId(payment.payment_date, {
                          shortMonth: true,
                        })}{" "}
                        &bull; Dicatat{" "}
                        {formatDateTimeWib(
                          payment.created_at,
                          booking.villa.timezone
                        )}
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

                  {payment.admin_notes ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Catatan pengelola:{" "}
                      <span className="text-foreground">
                        {payment.admin_notes}
                      </span>
                    </p>
                  ) : null}

                  {payment.status === "rejected" && payment.rejection_reason ? (
                    <Alert variant="destructive">
                      <AlertCircleIcon strokeWidth={1.5} />
                      <AlertTitle>Alasan Penolakan</AlertTitle>
                      <AlertDescription>
                        {payment.rejection_reason}
                      </AlertDescription>
                    </Alert>
                  ) : null}

                  {/* Pratinjau Bukti Transfer Privat (Signed URL) */}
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
                            className="relative size-12 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                          onClick={() => setPreviewPayment(payment)}
                        >
                          <EyeIcon data-icon="inline-start" strokeWidth={1.5} />
                          Lihat Bukti
                        </Button>
                      )}
                    </div>
                  ) : null}

                  {/* Tombol Verifikasi & Tolak untuk Bukti Menunggu Verifikasi */}
                  {payment.status === "pending_verification" ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        data-testid="verify-payment-trigger"
                        onClick={() => openVerifyDialog(payment)}
                      >
                        <CheckIcon data-icon="inline-start" strokeWidth={1.5} />
                        Verifikasi Pembayaran
                      </Button>

                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        data-testid="reject-payment-trigger"
                        onClick={() => openRejectDialog(payment)}
                      >
                        <XIcon data-icon="inline-start" strokeWidth={1.5} />
                        Tolak Bukti
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Dialog Pratinjau Foto Bukti */}
      <Dialog
        open={previewPayment !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewPayment(null);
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

      {/* Dialog Verifikasi Pembayaran */}
      <Dialog
        open={verifyTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isVerifying) setVerifyTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verifikasi Pembayaran</DialogTitle>
            <DialogDescription>
              Anda dapat mengoreksi nominal dan metode aktual sesuai mutasi
              rekening sebelum menyimpan. Bila total terverifikasi mencapai
              minimal DP (
              <strong className="tabular-nums">
                {formatRupiah(booking.dp_amount)}
              </strong>
              ), status pesanan otomatis naik menjadi{" "}
              <strong>Dikonfirmasi</strong>.
            </DialogDescription>
          </DialogHeader>

          <form
            id="verify-payment-form"
            onSubmit={handleVerifySubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            {verifyError ? (
              <Alert variant="destructive">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Verifikasi Gagal</AlertTitle>
                <AlertDescription>{verifyError}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="verify-amount-input">
                  Nominal Aktual Diterima (Rp)
                </FieldLabel>
                <Input
                  id="verify-amount-input"
                  type="number"
                  min={1}
                  value={verifyAmountInput}
                  onChange={(e) => setVerifyAmountInput(e.target.value)}
                  disabled={isVerifying}
                  className="tabular-nums"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="verify-method-select">
                  Metode Pembayaran
                </FieldLabel>
                <Select
                  value={verifyMethod}
                  onValueChange={(value) => {
                    if (value) setVerifyMethod(value);
                  }}
                  disabled={isVerifying}
                >
                  <SelectTrigger id="verify-method-select" className="w-full">
                    <SelectValue>{verifyMethod}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {PAYMENT_METHOD_OPTIONS.map((method) => (
                        <SelectItem key={method} value={method}>
                          {method}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="verify-notes-input">
                  Catatan Verifikasi (Opsional)
                </FieldLabel>
                <Textarea
                  id="verify-notes-input"
                  rows={2}
                  placeholder="Contoh: Sesuai mutasi BCA tanggal hari ini"
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  disabled={isVerifying}
                />
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter showCloseButton>
            <Button
              type="submit"
              form="verify-payment-form"
              disabled={isVerifying}
              data-testid="verify-payment-submit"
            >
              {isVerifying ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Memverifikasi...
                </>
              ) : (
                "Simpan & Verifikasi"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Tolak Bukti Pembayaran */}
      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isRejecting) setRejectTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tolak Bukti Pembayaran</DialogTitle>
            <DialogDescription>
              Alasan penolakan wajib diisi agar tamu mengetahui hal yang perlu
              diperbaiki. Jika tidak ada bukti lain yang menunggu, status
              pesanan akan kembali ke <strong>Menunggu Pembayaran</strong>{" "}
              dengan batas waktu baru.
            </DialogDescription>
          </DialogHeader>

          <form
            id="reject-payment-form"
            onSubmit={handleRejectSubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            {rejectError ? (
              <Alert variant="destructive">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Gagal Menolak Bukti</AlertTitle>
                <AlertDescription>{rejectError}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="reject-reason-input">
                  Alasan Penolakan (Wajib)
                </FieldLabel>
                <Textarea
                  id="reject-reason-input"
                  rows={3}
                  placeholder="Contoh: Nominal transfer belum masuk ke rekening atau foto struk buram"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  disabled={isRejecting}
                />
                <FieldDescription>
                  Pesan ini akan terlihat oleh tamu di halaman Cek Pesanan.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter showCloseButton>
            <Button
              type="submit"
              form="reject-payment-form"
              variant="destructive"
              disabled={isRejecting}
              data-testid="reject-payment-submit"
            >
              {isRejecting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Memproses...
                </>
              ) : (
                "Tolak Bukti Pembayaran"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Catat Pembayaran / Refund Manual */}
      <Dialog
        open={recordOpen}
        onOpenChange={(open) => {
          if (!open && !isRecording) setRecordOpen(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Catat Pembayaran / Refund Manual</DialogTitle>
            <DialogDescription>
              Catat pelunasan tunai/transfer, biaya tambahan, atau pengembalian
              dana (refund) secara langsung sebagai transaksi terverifikasi.
            </DialogDescription>
          </DialogHeader>

          <form
            id="record-payment-form"
            onSubmit={handleRecordSubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            {recordError ? (
              <Alert variant="destructive">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Gagal Mencatat Pembayaran</AlertTitle>
                <AlertDescription>{recordError}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="record-payment-type">
                  Jenis Transaksi
                </FieldLabel>
                <Select
                  value={recordType}
                  onValueChange={(value) => {
                    if (
                      value === "dp" ||
                      value === "pelunasan" ||
                      value === "tambahan" ||
                      value === "refund"
                    ) {
                      setRecordType(value);
                    }
                  }}
                  disabled={isRecording}
                >
                  <SelectTrigger id="record-payment-type" className="w-full">
                    <SelectValue>{PAYMENT_TYPE_LABEL[recordType]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {canRecordInflow ? (
                        <>
                          <SelectItem value="dp">DP (Uang Muka)</SelectItem>
                          <SelectItem value="pelunasan">Pelunasan</SelectItem>
                          <SelectItem value="tambahan">
                            Biaya Tambahan
                          </SelectItem>
                        </>
                      ) : null}
                      <SelectItem value="refund">
                        Refund (Pengembalian Dana)
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field
                data-invalid={Boolean(recordFieldErrors.amount) || undefined}
              >
                <FieldLabel htmlFor="record-payment-amount">
                  Nominal (Rp)
                </FieldLabel>
                <Input
                  id="record-payment-amount"
                  type="number"
                  min={1}
                  step={50000}
                  value={recordAmountInput}
                  onChange={(e) => setRecordAmountInput(e.target.value)}
                  disabled={isRecording}
                  aria-invalid={Boolean(recordFieldErrors.amount) || undefined}
                  className="tabular-nums"
                />
                {recordFieldErrors.amount?.[0] ? (
                  <FieldError>{recordFieldErrors.amount[0]}</FieldError>
                ) : null}
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="record-payment-method">
                    Metode
                  </FieldLabel>
                  <Select
                    value={recordMethod}
                    onValueChange={(value) => {
                      if (value) setRecordMethod(value);
                    }}
                    disabled={isRecording}
                  >
                    <SelectTrigger id="record-payment-method" className="w-full">
                      <SelectValue>{recordMethod}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {PAYMENT_METHOD_OPTIONS.map((method) => (
                          <SelectItem key={method} value={method}>
                            {method}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="record-payment-date">
                    Tanggal Bayar
                  </FieldLabel>
                  <Input
                    id="record-payment-date"
                    type="date"
                    value={recordDate}
                    onChange={(e) => setRecordDate(e.target.value)}
                    disabled={isRecording}
                    className="tabular-nums"
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="record-payment-notes">
                  Catatan (Opsional)
                </FieldLabel>
                <Textarea
                  id="record-payment-notes"
                  rows={2}
                  placeholder="Contoh: Pelunasan tunai saat check-in / refund selisih reschedule via BCA"
                  value={recordNotes}
                  onChange={(e) => setRecordNotes(e.target.value)}
                  disabled={isRecording}
                />
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter showCloseButton>
            <Button
              type="submit"
              form="record-payment-form"
              disabled={isRecording}
              data-testid="record-payment-submit"
            >
              {isRecording ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Transaksi"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
