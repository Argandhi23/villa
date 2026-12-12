"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileTextIcon,
  XIcon,
} from "lucide-react";
import {
  BookingStatusBadge,
  PAYMENT_TYPE_LABEL,
  PaymentStatusBadge,
} from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  rejectAdminPaymentAction,
  verifyAdminPaymentAction,
} from "@/features/payments/admin-actions";
import { ADMIN_PAYMENT_METHOD_OPTIONS } from "@/features/payments/admin-schemas";
import type { AdminPaymentLedgerItem } from "@/features/payments/admin-types";
import { formatDateId, formatDateTimeWib, formatRupiah } from "@/lib/format";

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) {
    return 0;
  }
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

interface AdminPaymentLedgerClientProps {
  items: readonly AdminPaymentLedgerItem[];
  timeZone: string;
}

export function AdminPaymentLedgerClient({
  items,
  timeZone,
}: AdminPaymentLedgerClientProps) {
  const [prevServerItems, setPrevServerItems] = useState(items);
  const [localItems, setLocalItems] =
    useState<readonly AdminPaymentLedgerItem[]>(items);

  if (items !== prevServerItems) {
    setPrevServerItems(items);
    setLocalItems(items);
  }

  // Pratinjau Bukti Transfer (Signed URL)
  const [previewTarget, setPreviewTarget] =
    useState<AdminPaymentLedgerItem | null>(null);

  // Dialog Verifikasi Pembayaran
  const [verifyTarget, setVerifyTarget] =
    useState<AdminPaymentLedgerItem | null>(null);
  const [verifyAmountInput, setVerifyAmountInput] = useState("");
  const [verifyMethod, setVerifyMethod] = useState("Transfer Bank");
  const [verifyNotes, setVerifyNotes] = useState("");
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Dialog Tolak Bukti Pembayaran
  const [rejectTarget, setRejectTarget] =
    useState<AdminPaymentLedgerItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);

  function openVerifyDialog(payment: AdminPaymentLedgerItem) {
    setPreviewTarget(null);
    setVerifyTarget(payment);
    setVerifyAmountInput(String(payment.amount));
    setVerifyMethod(payment.payment_method || "Transfer Bank");
    setVerifyNotes(payment.admin_notes ?? "");
    setVerifyError(null);
  }

  function openRejectDialog(payment: AdminPaymentLedgerItem) {
    setPreviewTarget(null);
    setRejectTarget(payment);
    setRejectReason("");
    setRejectError(null);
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
    const targetId = verifyTarget.id;
    const trimmedNotes = verifyNotes.trim() || null;
    const result = await verifyAdminPaymentAction({
      paymentId: targetId,
      verifiedAmount: amount,
      paymentMethod: verifyMethod,
      adminNotes: verifyNotes,
    });

    if (!result.ok) {
      setVerifyError(result.message);
      setIsVerifying(false);
      return;
    }

    setLocalItems((prev) =>
      prev.map((item) =>
        item.id === targetId
          ? {
              ...item,
              status: "verified",
              amount,
              payment_method: verifyMethod,
              admin_notes: trimmedNotes,
              booking_status: result.data.booking_status,
            }
          : item
      )
    );
    setVerifyTarget(null);
    setIsVerifying(false);
  }

  async function handleRejectSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejectTarget) return;

    setRejectError(null);
    const trimmedReason = rejectReason.trim();
    if (trimmedReason.length < 3) {
      setRejectError("Alasan penolakan wajib diisi minimal 3 karakter.");
      return;
    }

    setIsRejecting(true);
    const targetId = rejectTarget.id;
    const result = await rejectAdminPaymentAction({
      paymentId: targetId,
      rejectionReason: trimmedReason,
    });

    if (!result.ok) {
      setRejectError(result.message);
      setIsRejecting(false);
      return;
    }

    setLocalItems((prev) =>
      prev.map((item) =>
        item.id === targetId
          ? {
              ...item,
              status: "rejected",
              rejection_reason: trimmedReason,
              booking_status: result.data.booking_status,
            }
          : item
      )
    );
    setRejectTarget(null);
    setRejectReason("");
    setIsRejecting(false);
  }

  const verifyMethodChoices = Array.from(
    new Set([
      ...ADMIN_PAYMENT_METHOD_OPTIONS,
      ...(verifyTarget?.payment_method ? [verifyTarget.payment_method] : []),
    ])
  );

  return (
    <>
      {/* Desktop Ledger Table */}
      <div className="hidden md:block">
        <Table data-testid="admin-payments-table">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-3">Tanggal</TableHead>
              <TableHead className="px-3">Pemesanan &amp; Tamu</TableHead>
              <TableHead className="px-3">Jenis &amp; Metode</TableHead>
              <TableHead className="px-3 text-right">Nominal</TableHead>
              <TableHead className="px-3">Bukti</TableHead>
              <TableHead className="px-3">Status</TableHead>
              <TableHead className="px-3 text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {localItems.map((payment) => (
              <TableRow
                key={payment.id}
                data-testid="admin-payment-row"
                data-payment-id={payment.id}
              >
                <TableCell className="px-3 tabular-nums">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-foreground">
                      {formatDateId(payment.payment_date, { shortMonth: true })}
                    </span>
                    <span className="text-[0.6875rem] text-muted-foreground">
                      {formatDateTimeWib(payment.created_at, timeZone)}
                    </span>
                  </div>
                </TableCell>

                <TableCell className="px-3">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/admin/pemesanan/${payment.booking_id}#pembayaran`}
                        className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline tabular-nums"
                      >
                        {payment.booking_code}
                      </Link>
                      <BookingStatusBadge status={payment.booking_status} />
                    </div>
                    <span className="text-xs text-foreground">
                      {payment.guest_name}{" "}
                      <span className="text-primary">
                        &bull; {payment.room_name_snapshot}
                        {payment.room_unit_label_snapshot
                          ? ` (${payment.room_unit_label_snapshot})`
                          : ""}
                      </span>
                    </span>
                    <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
                      Total {formatRupiah(payment.booking_total_amount)} &bull;
                      DP {formatRupiah(payment.booking_dp_amount)}
                    </span>
                  </div>
                </TableCell>

                <TableCell className="px-3 whitespace-normal">
                  <div className="flex max-w-[180px] flex-col gap-0.5">
                    <span className="font-medium text-foreground">
                      {PAYMENT_TYPE_LABEL[payment.payment_type]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {payment.payment_method}
                    </span>
                    {payment.sender_note ? (
                      <span className="truncate text-[0.6875rem] text-muted-foreground">
                        Pengirim: {payment.sender_note}
                      </span>
                    ) : null}
                    {payment.admin_notes ? (
                      <span className="truncate text-[0.6875rem] text-muted-foreground">
                        Catatan: {payment.admin_notes}
                      </span>
                    ) : null}
                  </div>
                </TableCell>

                <TableCell className="px-3 text-right tabular-nums">
                  <span
                    className={
                      payment.payment_type === "refund"
                        ? "font-semibold text-status-danger-foreground"
                        : "font-semibold text-foreground"
                    }
                  >
                    {payment.payment_type === "refund" ? "-" : ""}
                    {formatRupiah(payment.amount)}
                  </span>
                </TableCell>

                <TableCell className="px-3">
                  {payment.has_proof && payment.proof_signed_url ? (
                    payment.proof_is_pdf ? (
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
                        data-testid="payment-proof-pdf-link"
                      >
                        <FileTextIcon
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
                        onClick={() => setPreviewTarget(payment)}
                        data-testid="payment-proof-preview-trigger"
                      >
                        <EyeIcon data-icon="inline-start" strokeWidth={1.5} />
                        Lihat Bukti
                      </Button>
                    )
                  ) : (
                    <Badge variant="neutral">Manual</Badge>
                  )}
                </TableCell>

                <TableCell className="px-3 whitespace-normal">
                  <div className="flex max-w-[160px] flex-col gap-1">
                    <PaymentStatusBadge status={payment.status} />
                    {payment.status === "rejected" &&
                    payment.rejection_reason ? (
                      <span className="line-clamp-2 text-[0.6875rem] text-status-danger-foreground">
                        {payment.rejection_reason}
                      </span>
                    ) : null}
                  </div>
                </TableCell>

                <TableCell className="px-3 text-right">
                  {payment.status === "pending_verification" ? (
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="default"
                        size="xs"
                        data-testid="ledger-verify-trigger"
                        onClick={() => openVerifyDialog(payment)}
                      >
                        <CheckIcon data-icon="inline-start" strokeWidth={1.5} />
                        Verifikasi
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="xs"
                        data-testid="ledger-reject-trigger"
                        onClick={() => openRejectDialog(payment)}
                      >
                        <XIcon data-icon="inline-start" strokeWidth={1.5} />
                        Tolak
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="xs"
                      render={
                        <Link
                          href={`/admin/pemesanan/${payment.booking_id}#pembayaran`}
                        />
                      }
                      nativeButton={false}
                    >
                      Pesanan
                      <ArrowRightIcon
                        data-icon="inline-end"
                        strokeWidth={1.5}
                      />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Stacked Cards */}
      <ul
        data-testid="admin-payments-mobile-list"
        className="flex flex-col divide-y divide-border md:hidden"
      >
        {localItems.map((payment) => (
          <li key={payment.id} className="flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href={`/admin/pemesanan/${payment.booking_id}#pembayaran`}
                    className="text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline tabular-nums"
                  >
                    {payment.booking_code}
                  </Link>
                  <BookingStatusBadge status={payment.booking_status} />
                </div>
                <span className="truncate text-sm font-medium text-foreground">
                  {payment.guest_name}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {PAYMENT_TYPE_LABEL[payment.payment_type]} &bull;{" "}
                  {payment.payment_method}
                </span>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={
                    payment.payment_type === "refund"
                      ? "text-sm font-semibold text-status-danger-foreground tabular-nums"
                      : "text-sm font-semibold text-foreground tabular-nums"
                  }
                >
                  {payment.payment_type === "refund" ? "-" : ""}
                  {formatRupiah(payment.amount)}
                </span>
                <PaymentStatusBadge status={payment.status} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span>
                Tgl bayar{" "}
                {formatDateId(payment.payment_date, { shortMonth: true })}
              </span>
              <span>
                DP {formatRupiah(payment.booking_dp_amount)} / Total{" "}
                {formatRupiah(payment.booking_total_amount)}
              </span>
            </div>

            {payment.sender_note ? (
              <p className="text-xs text-muted-foreground">
                Pengirim:{" "}
                <span className="text-foreground">{payment.sender_note}</span>
              </p>
            ) : null}

            {payment.status === "rejected" && payment.rejection_reason ? (
              <p className="rounded-md border border-status-danger-border bg-status-danger/60 px-2.5 py-1.5 text-xs text-status-danger-foreground">
                Alasan ditolak: {payment.rejection_reason}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
              {payment.has_proof && payment.proof_signed_url ? (
                payment.proof_is_pdf ? (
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
                    <FileTextIcon data-icon="inline-start" strokeWidth={1.5} />
                    Buka PDF
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setPreviewTarget(payment)}
                  >
                    <EyeIcon data-icon="inline-start" strokeWidth={1.5} />
                    Lihat Bukti
                  </Button>
                )
              ) : null}

              {payment.status === "pending_verification" ? (
                <>
                  <Button
                    type="button"
                    variant="default"
                    size="xs"
                    onClick={() => openVerifyDialog(payment)}
                  >
                    <CheckIcon data-icon="inline-start" strokeWidth={1.5} />
                    Verifikasi
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    onClick={() => openRejectDialog(payment)}
                  >
                    <XIcon data-icon="inline-start" strokeWidth={1.5} />
                    Tolak
                  </Button>
                </>
              ) : (
                <Button
                  variant="outline"
                  size="xs"
                  render={
                    <Link
                      href={`/admin/pemesanan/${payment.booking_id}#pembayaran`}
                    />
                  }
                  nativeButton={false}
                >
                  Detail Pesanan
                  <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Dialog Pratinjau Bukti Pembayaran (Signed URL) */}
      <Dialog
        open={previewTarget !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewTarget(null);
        }}
      >
        <DialogContent
          className="sm:max-w-2xl"
          data-testid="payment-proof-preview-dialog"
        >
          <DialogHeader>
            <DialogTitle>Pratinjau Bukti Transfer</DialogTitle>
            <DialogDescription className="tabular-nums">
              {previewTarget
                ? `${previewTarget.booking_code} • ${previewTarget.guest_name} • ${PAYMENT_TYPE_LABEL[previewTarget.payment_type]} ${formatRupiah(previewTarget.amount)}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {previewTarget?.proof_signed_url ? (
            <div className="flex flex-col gap-3">
              {previewTarget.proof_is_pdf ? (
                <div className="flex flex-col items-center gap-2 rounded-md border border-border bg-secondary/40 px-4 py-8 text-center">
                  <FileTextIcon
                    strokeWidth={1.5}
                    className="size-8 text-primary"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-foreground">
                    Dokumen Bukti Transfer (PDF)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tautan privat aman berlaku 10 menit. Buka di tab baru untuk
                    memeriksa seluruh halaman dokumen.
                  </p>
                </div>
              ) : (
                <div className="relative flex max-h-[65vh] w-full items-center justify-center overflow-auto rounded-md border border-border bg-secondary/40 p-2">
                  <Image
                    src={previewTarget.proof_signed_url}
                    alt={`Bukti transfer ${previewTarget.booking_code}`}
                    width={1200}
                    height={1200}
                    unoptimized
                    className="h-auto max-h-[60vh] w-auto max-w-full rounded-sm object-contain"
                  />
                </div>
              )}

              {previewTarget.sender_note ? (
                <p className="text-xs text-muted-foreground">
                  Catatan pengirim:{" "}
                  <span className="font-medium text-foreground">
                    {previewTarget.sender_note}
                  </span>
                </p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter showCloseButton>
            {previewTarget?.proof_signed_url ? (
              <Button
                variant="outline"
                render={
                  <a
                    href={previewTarget.proof_signed_url}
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

            {previewTarget?.status === "pending_verification" ? (
              <>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => openRejectDialog(previewTarget)}
                >
                  <XIcon data-icon="inline-start" strokeWidth={1.5} />
                  Tolak Bukti
                </Button>
                <Button
                  type="button"
                  variant="default"
                  onClick={() => openVerifyDialog(previewTarget)}
                >
                  <CheckIcon data-icon="inline-start" strokeWidth={1.5} />
                  Verifikasi
                </Button>
              </>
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
        <DialogContent data-testid="verify-payment-dialog">
          <DialogHeader>
            <DialogTitle>Verifikasi Pembayaran</DialogTitle>
            <DialogDescription>
              {verifyTarget ? (
                <>
                  Pesanan{" "}
                  <strong className="tabular-nums">
                    {verifyTarget.booking_code}
                  </strong>{" "}
                  ({verifyTarget.guest_name}). Anda dapat mengoreksi nominal dan
                  metode aktual sesuai mutasi rekening. Bila total terverifikasi
                  mencapai minimal DP (
                  <strong className="tabular-nums">
                    {formatRupiah(verifyTarget.booking_dp_amount)}
                  </strong>
                  ), status pesanan otomatis naik menjadi{" "}
                  <strong>Dikonfirmasi</strong>.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          <form
            id="ledger-verify-payment-form"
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
                <FieldLabel htmlFor="ledger-verify-amount">
                  Nominal Aktual Diterima (Rp)
                </FieldLabel>
                <Input
                  id="ledger-verify-amount"
                  type="number"
                  min={1}
                  value={verifyAmountInput}
                  onChange={(event) => setVerifyAmountInput(event.target.value)}
                  disabled={isVerifying}
                  className="tabular-nums"
                  data-testid="ledger-verify-amount-input"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="ledger-verify-method">
                  Metode Pembayaran
                </FieldLabel>
                <Select
                  value={verifyMethod}
                  onValueChange={(value) => {
                    if (value) setVerifyMethod(value);
                  }}
                  disabled={isVerifying}
                >
                  <SelectTrigger id="ledger-verify-method" className="w-full">
                    <SelectValue>{verifyMethod}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {verifyMethodChoices.map((method) => (
                        <SelectItem key={method} value={method}>
                          {method}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="ledger-verify-notes">
                  Catatan Verifikasi (Opsional)
                </FieldLabel>
                <Textarea
                  id="ledger-verify-notes"
                  rows={2}
                  placeholder="Contoh: Sesuai mutasi rekening BCA hari ini"
                  value={verifyNotes}
                  onChange={(event) => setVerifyNotes(event.target.value)}
                  disabled={isVerifying}
                />
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter showCloseButton>
            <Button
              type="submit"
              form="ledger-verify-payment-form"
              disabled={isVerifying}
              data-testid="ledger-verify-submit"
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
        <DialogContent data-testid="reject-payment-dialog">
          <DialogHeader>
            <DialogTitle>Tolak Bukti Pembayaran</DialogTitle>
            <DialogDescription>
              {rejectTarget ? (
                <>
                  Pesanan{" "}
                  <strong className="tabular-nums">
                    {rejectTarget.booking_code}
                  </strong>{" "}
                  ({rejectTarget.guest_name}). Alasan penolakan wajib diisi agar
                  tamu mengetahui kendalanya. Bila tidak ada bukti lain yang
                  menunggu, status pesanan kembali ke{" "}
                  <strong>Menunggu Pembayaran</strong> dengan batas waktu baru.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          <form
            id="ledger-reject-payment-form"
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
                <FieldLabel htmlFor="ledger-reject-reason">
                  Alasan Penolakan (Wajib)
                </FieldLabel>
                <Textarea
                  id="ledger-reject-reason"
                  rows={3}
                  placeholder="Contoh: Dana belum masuk ke mutasi rekening atau bukti transfer tidak terbaca"
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  disabled={isRejecting}
                  data-testid="ledger-reject-reason-input"
                />
                <FieldDescription>
                  Alasan ini akan tampil untuk tamu di halaman Cek Pesanan.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter showCloseButton>
            <Button
              type="submit"
              form="ledger-reject-payment-form"
              variant="destructive"
              disabled={isRejecting}
              data-testid="ledger-reject-submit"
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
    </>
  );
}
