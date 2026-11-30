"use client";

import { useRef, useState } from "react";
import {
  AlertCircleIcon,
  Building2Icon,
  CheckCircle2Icon,
  FileTextIcon,
  LandmarkIcon,
  MessageCircleIcon,
  UploadIcon,
  XIcon,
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
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/lib/format";
import { MAX_PROOF_FILE_SIZE_BYTES } from "@/lib/proof-constants";
import {
  buildGuestProofUploadedWhatsAppUrl,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";
import { CopyButton } from "@/features/booking/components/copy-button";
import { uploadGuestProofAction } from "@/features/payments/actions";
import type {
  GuestAllowedPaymentType,
  GuestOrderDetail,
  UploadGuestProofResult,
} from "@/features/payments/types";

const MAX_CLIENT_TRANSPORT_BYTES = 6.5 * 1024 * 1024; // Jaga di bawah batas 7 MB bodySizeLimit

const GUEST_PAYMENT_TYPE_OPTIONS: Array<{
  value: GuestAllowedPaymentType;
  label: string;
}> = [
  { value: "dp", label: "DP (Uang Muka)" },
  { value: "pelunasan", label: "Pelunasan" },
];

const PAYMENT_METHOD_OPTIONS = [
  { value: "Transfer Bank", label: "Transfer Bank" },
  { value: "QRIS", label: "QRIS" },
  { value: "Virtual Account", label: "Virtual Account" },
  { value: "E-Wallet", label: "E-Wallet" },
];

function formatFileSizeKbMb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface PaymentProofUploadFormProps {
  order: GuestOrderDetail;
  verifiedWhatsapp: string;
  onUploadSuccess: (result: UploadGuestProofResult) => void;
}

export function PaymentProofUploadForm({
  order,
  verifiedWhatsapp,
  onUploadSuccess,
}: PaymentProofUploadFormProps) {
  const [paymentType, setPaymentType] = useState<GuestAllowedPaymentType>(
    order.default_payment_type
  );
  const [amountInput, setAmountInput] = useState<string>(
    String(order.default_payment_amount)
  );
  const [paymentMethod, setPaymentMethod] = useState<string>("Transfer Bank");
  const [senderNote, setSenderNote] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastUploaded, setLastUploaded] = useState<
    UploadGuestProofResult["uploadedPayment"] | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const copyableBankAccount = /^[\d\s-]+$/.test(
    order.villa.bank_account_number
  )
    ? order.villa.bank_account_number.replace(/[\s-]+/g, "")
    : order.villa.bank_account_number;

  const isStatusEligible =
    order.status === "awaiting_payment" ||
    order.status === "awaiting_confirmation" ||
    (order.status === "confirmed" && order.payment_summary.remaining_amount > 0);

  const reachedMaxUploads = order.proof_upload_count >= order.max_proof_uploads;

  const adminHelpWaUrl = (() => {
    try {
      return buildWhatsAppUrl(
        order.villa.whatsapp_number,
        `Halo Admin ${order.villa.name}, saya butuh bantuan terkait unggah bukti transfer pesanan ${order.booking_code}.`
      );
    } catch {
      return null;
    }
  })();

  const uploadedWaUrl = (() => {
    if (!lastUploaded) {
      return null;
    }
    try {
      return buildGuestProofUploadedWhatsAppUrl({
        adminWhatsapp: order.villa.whatsapp_number,
        bookingCode: order.booking_code,
        guestName: order.guest_name,
        paymentType: lastUploaded.payment_type,
        amount: lastUploaded.amount,
        villaName: order.villa.name,
      });
    } catch {
      return null;
    }
  })();

  function handlePaymentTypeChange(nextType: GuestAllowedPaymentType) {
    setPaymentType(nextType);
    if (nextType === "dp") {
      const remainingDp = Math.max(
        1,
        order.dp_amount - order.payment_summary.net_paid_amount
      );
      setAmountInput(String(remainingDp));
    } else {
      const remainingTotal = Math.max(
        1,
        order.payment_summary.remaining_amount || order.total_amount
      );
      setAmountInput(String(remainingTotal));
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.paymentType;
      delete next.amount;
      return next;
    });
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setSubmitError(null);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.proofFile;
      return next;
    });
  }

  function handleClearFile() {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.proofFile;
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !order.can_upload_proof) {
      return;
    }

    setSubmitError(null);
    setLastUploaded(null);

    const nextErrors: Record<string, string[]> = {};
    const numericAmount = Number(amountInput.replace(/[^\d]/g, ""));
    if (!Number.isInteger(numericAmount) || numericAmount <= 0) {
      nextErrors.amount = ["Nominal transfer harus lebih dari Rp 0."];
    }

    if (!selectedFile) {
      nextErrors.proofFile = [
        "Silakan pilih file bukti transfer terlebih dahulu.",
      ];
    } else if (selectedFile.size === 0) {
      nextErrors.proofFile = [
        "File bukti transfer kosong. Silakan pilih file yang valid.",
      ];
    } else if (selectedFile.size > MAX_CLIENT_TRANSPORT_BYTES) {
      nextErrors.proofFile = ["Ukuran file maksimal 5 MB."];
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSubmitError(Object.values(nextErrors)[0]?.[0] ?? null);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.set("bookingCode", order.booking_code);
      formData.set("whatsapp", verifiedWhatsapp);
      formData.set("paymentType", paymentType);
      formData.set("amount", String(numericAmount));
      formData.set("paymentMethod", paymentMethod);
      formData.set("senderNote", senderNote.trim());
      if (selectedFile) {
        formData.set("proofFile", selectedFile);
      }

      const result = await uploadGuestProofAction(formData);

      if (!result.ok) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        setSubmitError(result.message);
        return;
      }

      setLastUploaded(result.data.uploadedPayment);
      setPaymentType(result.data.order.default_payment_type);
      setAmountInput(String(result.data.order.default_payment_amount));
      setSenderNote("");
      handleClearFile();
      onUploadSuccess(result.data);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isStatusEligible) {
    return null;
  }

  const amountError = fieldErrors.amount?.[0];
  const senderNoteError = fieldErrors.senderNote?.[0];
  const proofFileError = fieldErrors.proofFile?.[0];
  const isSelectedFileOversized =
    selectedFile !== null && selectedFile.size > MAX_PROOF_FILE_SIZE_BYTES;

  return (
    <Card className="rounded-2xl">
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <LandmarkIcon
            strokeWidth={1.5}
            className="size-4 text-primary"
            aria-hidden="true"
          />
          <span>Instruksi Transfer &amp; Unggah Bukti</span>
        </CardTitle>
        <CardDescription>
          Lakukan transfer ke rekening resmi {order.villa.name}, lalu unggah
          struk atau bukti transfer di bawah ini.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {/* Kartu Rekening Tujuan */}
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/45 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Bank Tujuan</span>
              <span className="text-sm font-semibold text-foreground">
                {order.villa.bank_name}
              </span>
            </div>
            <Building2Icon
              strokeWidth={1.5}
              className="size-5 text-muted-foreground"
              aria-hidden="true"
            />
          </div>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">
                Nomor Rekening
              </span>
              <span
                data-testid="order-bank-account"
                className="text-lg font-semibold tracking-wide text-foreground tabular-nums"
              >
                {order.villa.bank_account_number}
              </span>
            </div>
            <CopyButton value={copyableBankAccount} label="Salin Rekening" />
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Atas Nama</span>
            <span className="text-sm font-medium text-foreground">
              {order.villa.bank_account_holder}
            </span>
          </div>

          <Separator />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-[0.6875rem] text-muted-foreground">
                  Minimal DP ({order.dp_percentage_snapshot}%)
                </span>
                <span className="text-sm font-semibold text-primary tabular-nums">
                  {formatRupiah(order.dp_amount)}
                </span>
              </div>
              <CopyButton
                value={String(order.dp_amount)}
                label="Salin"
                size="xs"
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-[0.6875rem] text-muted-foreground">
                  Sisa Tagihan
                </span>
                <span className="text-sm font-semibold text-foreground tabular-nums">
                  {formatRupiah(order.payment_summary.remaining_amount)}
                </span>
              </div>
              {order.payment_summary.remaining_amount > 0 ? (
                <CopyButton
                  value={String(order.payment_summary.remaining_amount)}
                  label="Salin"
                  size="xs"
                />
              ) : null}
            </div>
          </div>

          {order.villa.payment_notes ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {order.villa.payment_notes}
            </p>
          ) : null}
        </div>

        {/* Banner Sukses Setelah Unggah + Tombol WA */}
        {lastUploaded ? (
          <Alert
            data-testid="proof-upload-success"
            className="border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground"
          >
            <CheckCircle2Icon strokeWidth={1.5} />
            <AlertTitle>Bukti Transfer Berhasil Diunggah</AlertTitle>
            <AlertDescription className="flex flex-col gap-3 text-status-confirmed-foreground/90">
              <p>
                Bukti pembayaran sebesar{" "}
                <strong className="font-semibold tabular-nums">
                  {formatRupiah(lastUploaded.amount)}
                </strong>{" "}
                telah kami terima dan sedang menunggu verifikasi pengelola.
                Batas waktu penahanan jadwal Anda kini dijeda otomatis.
              </p>
              {uploadedWaUrl ? (
                <div>
                  <Button
                    size="sm"
                    className="rounded-full"
                    render={
                      <a
                        href={uploadedWaUrl}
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
                    Kabari Admin via WhatsApp
                  </Button>
                </div>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}

        {reachedMaxUploads ? (
          <Alert variant="warning">
            <AlertCircleIcon strokeWidth={1.5} />
            <AlertTitle>Batas Unggahan Bukti Tercapai (5/5)</AlertTitle>
            <AlertDescription className="flex flex-col gap-3">
              <p>
                Pesanan ini telah mencapai batas maksimal{" "}
                <span className="font-medium tabular-nums">
                  {order.max_proof_uploads} file
                </span>{" "}
                bukti pembayaran. Silakan hubungi pengelola melalui WhatsApp
                apabila Anda perlu mengirim bukti tambahan.
              </p>
              {adminHelpWaUrl ? (
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    render={
                      <a
                        href={adminHelpWaUrl}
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
                    Hubungi Pengelola via WhatsApp
                  </Button>
                </div>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Unggah Bukti Transfer
              </h3>
              <span className="text-xs text-muted-foreground tabular-nums">
                Kuota unggah: {order.proof_upload_count}/
                {order.max_proof_uploads} file
              </span>
            </div>

            {submitError ? (
              <Alert variant="destructive" data-testid="proof-upload-error">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Unggah Bukti Belum Berhasil</AlertTitle>
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field data-disabled={isSubmitting || undefined}>
                  <FieldLabel htmlFor="proof-payment-type">
                    Jenis Pembayaran <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Select
                    items={GUEST_PAYMENT_TYPE_OPTIONS}
                    value={paymentType}
                    onValueChange={(value) => {
                      if (value === "dp" || value === "pelunasan") {
                        handlePaymentTypeChange(value);
                      }
                    }}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger id="proof-payment-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      <SelectGroup>
                        {GUEST_PAYMENT_TYPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field
                  data-invalid={Boolean(amountError) || undefined}
                  data-disabled={isSubmitting || undefined}
                >
                  <FieldLabel htmlFor="proof-amount">
                    Nominal Transfer (Rp){" "}
                    <span className="text-destructive">*</span>
                  </FieldLabel>
                  <Input
                    id="proof-amount"
                    name="amount"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1000}
                    required
                    disabled={isSubmitting}
                    aria-invalid={Boolean(amountError) || undefined}
                    className="tabular-nums"
                    value={amountInput}
                    onChange={(event) => {
                      setAmountInput(event.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.amount;
                        return next;
                      });
                    }}
                  />
                  {amountError ? (
                    <FieldError>{amountError}</FieldError>
                  ) : (
                    <FieldDescription className="tabular-nums">
                      Terbaca:{" "}
                      {formatRupiah(
                        Number(amountInput.replace(/[^\d]/g, "")) || 0
                      )}
                    </FieldDescription>
                  )}
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field data-disabled={isSubmitting || undefined}>
                  <FieldLabel htmlFor="proof-method">
                    Metode Pembayaran
                  </FieldLabel>
                  <Select
                    items={PAYMENT_METHOD_OPTIONS}
                    value={paymentMethod}
                    onValueChange={(val) => {
                      if (val) {
                        setPaymentMethod(val);
                      }
                    }}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger id="proof-method" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false}>
                      <SelectGroup>
                        {PAYMENT_METHOD_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field
                  data-invalid={Boolean(senderNoteError) || undefined}
                  data-disabled={isSubmitting || undefined}
                >
                  <FieldLabel htmlFor="proof-sender-note">
                    Catatan Pengirim{" "}
                    <span className="font-normal text-muted-foreground">
                      (Opsional)
                    </span>
                  </FieldLabel>
                  <Textarea
                    id="proof-sender-note"
                    name="senderNote"
                    rows={1}
                    maxLength={200}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(senderNoteError) || undefined}
                    placeholder="Contoh: Transfer dari BCA a.n. Budi"
                    value={senderNote}
                    onChange={(event) => setSenderNote(event.target.value)}
                  />
                  {senderNoteError ? (
                    <FieldError>{senderNoteError}</FieldError>
                  ) : null}
                </Field>
              </div>

              <Field
                data-invalid={Boolean(proofFileError) || undefined}
                data-disabled={isSubmitting || undefined}
              >
                <FieldLabel htmlFor="proof-file-input">
                  File Bukti Transfer{" "}
                  <span className="text-destructive">*</span>
                </FieldLabel>

                <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-primary">
                        {selectedFile ? (
                          <FileTextIcon strokeWidth={1.5} className="size-4" />
                        ) : (
                          <UploadIcon strokeWidth={1.5} className="size-4" />
                        )}
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-sm font-medium text-foreground">
                          {selectedFile
                            ? selectedFile.name
                            : "Pilih foto struk atau dokumen PDF"}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {selectedFile
                            ? `${formatFileSizeKbMb(selectedFile.size)}${
                                isSelectedFileOversized
                                  ? " — melebihi batas 5 MB"
                                  : ""
                              }`
                            : "Format JPG, PNG, WEBP, atau PDF • Maksimal 5 MB"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedFile ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isSubmitting}
                          onClick={handleClearFile}
                        >
                          <XIcon data-icon="inline-start" strokeWidth={1.5} />
                          Hapus
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        disabled={isSubmitting}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {selectedFile ? "Ganti File" : "Pilih File"}
                      </Button>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    id="proof-file-input"
                    name="proofFile"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(proofFileError) || undefined}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </div>

                {proofFileError ? (
                  <FieldError>{proofFileError}</FieldError>
                ) : (
                  <FieldDescription>
                    Bukti transfer disimpan di ruang privat dan hanya dapat
                    dilihat melalui tautan aman sementara.
                  </FieldDescription>
                )}
              </Field>
            </FieldGroup>

            <Button
              type="submit"
              size="lg"
              className="w-full rounded-full sm:w-auto sm:px-6"
              disabled={isSubmitting}
              data-testid="proof-upload-submit"
            >
              {isSubmitting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Mengunggah Bukti...
                </>
              ) : (
                <>
                  <UploadIcon data-icon="inline-start" strokeWidth={1.5} />
                  Unggah Bukti Transfer
                </>
              )}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
