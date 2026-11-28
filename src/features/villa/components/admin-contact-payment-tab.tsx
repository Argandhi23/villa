"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  SaveIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { updateVillaContactPaymentAction } from "@/features/villa/admin-actions";
import type { AdminVillaSettings } from "@/features/villa/admin-types";
import { buildInstagramUrl } from "@/features/villa/villa-utils";
import { formatDateTimeWib } from "@/lib/format";
import { formatWhatsappDisplay, normalizeIndonesianPhone } from "@/lib/phone";

interface AdminContactPaymentTabProps {
  settings: AdminVillaSettings;
}

export function AdminContactPaymentTab({
  settings,
}: AdminContactPaymentTabProps) {
  const router = useRouter();

  const [bankName, setBankName] = useState(settings.bank_name);
  const [bankAccountNumber, setBankAccountNumber] = useState(
    settings.bank_account_number
  );
  const [bankAccountHolder, setBankAccountHolder] = useState(
    settings.bank_account_holder
  );
  const [paymentNotes, setPaymentNotes] = useState(
    settings.payment_notes ?? ""
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    settings.whatsapp_number
  );
  const [contactEmail, setContactEmail] = useState(
    settings.contact_email ?? ""
  );
  const [instagramHandle, setInstagramHandle] = useState(
    settings.instagram_handle ?? ""
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [lastUpdatedAt, setLastUpdatedAt] = useState(settings.updated_at);

  const normalizedWaPreview = normalizeIndonesianPhone(whatsappNumber);
  const instagramPreviewUrl = buildInstagramUrl(instagramHandle);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
    setIsSaving(true);

    const result = await updateVillaContactPaymentAction({
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      paymentNotes,
      whatsappNumber,
      contactEmail,
      instagramHandle,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSaving(false);
      return;
    }

    setWhatsappNumber(result.data.whatsapp_number);
    setLastUpdatedAt(result.data.updated_at);
    setSuccessMessage(
      "Informasi rekening pembayaran dan kontak pengelola berhasil disimpan."
    );
    setIsSaving(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="settings-contact-form"
      className="flex flex-col gap-5"
    >
      {errorMessage ? (
        <Alert variant="destructive" data-testid="settings-contact-error">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Gagal Menyimpan Rekening &amp; Kontak</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {successMessage ? (
        <Alert
          data-testid="settings-contact-success"
          className="border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground *:data-[slot=alert-description]:text-status-confirmed-foreground/90"
        >
          <CheckCircle2Icon strokeWidth={1.5} />
          <AlertTitle>Perubahan Disimpan</AlertTitle>
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Rekening Transfer Pembayaran</CardTitle>
          <CardDescription>
            Rekening ini ditampilkan kepada tamu pada instruksi pembayaran DP
            dan pelunasan di halaman Cek Pesanan serta template pesan WhatsApp.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <Field data-invalid={Boolean(fieldErrors.bankName) || undefined}>
                <FieldLabel htmlFor="villa-bank-name">Nama Bank</FieldLabel>
                <Input
                  id="villa-bank-name"
                  name="bankName"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Contoh: BCA / Mandiri / BRI"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.bankName) || undefined}
                />
                {fieldErrors.bankName?.[0] ? (
                  <FieldError>{fieldErrors.bankName[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={
                  Boolean(fieldErrors.bankAccountNumber) || undefined
                }
              >
                <FieldLabel htmlFor="villa-bank-account-number">
                  Nomor Rekening
                </FieldLabel>
                <Input
                  id="villa-bank-account-number"
                  name="bankAccountNumber"
                  inputMode="numeric"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="Contoh: 1234567890"
                  disabled={isSaving}
                  aria-invalid={
                    Boolean(fieldErrors.bankAccountNumber) || undefined
                  }
                  className="tabular-nums"
                />
                {fieldErrors.bankAccountNumber?.[0] ? (
                  <FieldError>{fieldErrors.bankAccountNumber[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={
                  Boolean(fieldErrors.bankAccountHolder) || undefined
                }
              >
                <FieldLabel htmlFor="villa-bank-account-holder">
                  Atas Nama Pemilik Rekening
                </FieldLabel>
                <Input
                  id="villa-bank-account-holder"
                  name="bankAccountHolder"
                  value={bankAccountHolder}
                  onChange={(e) => setBankAccountHolder(e.target.value)}
                  placeholder="Nama sesuai buku tabungan"
                  disabled={isSaving}
                  aria-invalid={
                    Boolean(fieldErrors.bankAccountHolder) || undefined
                  }
                />
                {fieldErrors.bankAccountHolder?.[0] ? (
                  <FieldError>{fieldErrors.bankAccountHolder[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <Field
              data-invalid={Boolean(fieldErrors.paymentNotes) || undefined}
            >
              <FieldLabel htmlFor="villa-payment-notes">
                Catatan Pembayaran (Opsional)
              </FieldLabel>
              <Textarea
                id="villa-payment-notes"
                name="paymentNotes"
                rows={3}
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="Contoh: Cantumkan Kode Booking pada berita transfer, lalu unggah bukti transfer melalui halaman Cek Pesanan."
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.paymentNotes) || undefined}
              />
              {fieldErrors.paymentNotes?.[0] ? (
                <FieldError>{fieldErrors.paymentNotes[0]}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Kontak Resmi &amp; Media Sosial</CardTitle>
          <CardDescription>
            Nomor WhatsApp otomatis dinormalisasi ke format internasional{" "}
            <span className="font-medium text-foreground tabular-nums">
              628...
            </span>{" "}
            untuk seluruh tombol Click-to-WhatsApp pada portal pelanggan.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <Field
                data-invalid={Boolean(fieldErrors.whatsappNumber) || undefined}
              >
                <FieldLabel htmlFor="villa-whatsapp-number">
                  Nomor WhatsApp Pengelola
                </FieldLabel>
                <Input
                  id="villa-whatsapp-number"
                  name="whatsappNumber"
                  type="tel"
                  inputMode="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="081234567890 atau 6281234567890"
                  disabled={isSaving}
                  aria-invalid={
                    Boolean(fieldErrors.whatsappNumber) || undefined
                  }
                  className="tabular-nums"
                />
                <FieldDescription className="tabular-nums">
                  {normalizedWaPreview
                    ? `Format tersimpan: ${normalizedWaPreview} (${formatWhatsappDisplay(normalizedWaPreview)}).`
                    : "Menerima awalan 08..., +628..., atau 628..."}
                </FieldDescription>
                {fieldErrors.whatsappNumber?.[0] ? (
                  <FieldError>{fieldErrors.whatsappNumber[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors.contactEmail) || undefined}
              >
                <FieldLabel htmlFor="villa-contact-email">
                  Email Kontak (Opsional)
                </FieldLabel>
                <Input
                  id="villa-contact-email"
                  name="contactEmail"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="halo@pondokrummi.id"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.contactEmail) || undefined}
                />
                {fieldErrors.contactEmail?.[0] ? (
                  <FieldError>{fieldErrors.contactEmail[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors.instagramHandle) || undefined}
              >
                <FieldLabel htmlFor="villa-instagram-handle">
                  Instagram (Opsional)
                </FieldLabel>
                <Input
                  id="villa-instagram-handle"
                  name="instagramHandle"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="@villapondokrummi"
                  disabled={isSaving}
                  aria-invalid={
                    Boolean(fieldErrors.instagramHandle) || undefined
                  }
                />
                <FieldDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>Isi @username atau URL profil Instagram.</span>
                  {instagramPreviewUrl ? (
                    <a
                      href={instagramPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Buka profil
                      <ArrowUpRightIcon
                        strokeWidth={1.5}
                        className="size-3.5"
                      />
                    </a>
                  ) : null}
                </FieldDescription>
                {fieldErrors.instagramHandle?.[0] ? (
                  <FieldError>{fieldErrors.instagramHandle[0]}</FieldError>
                ) : null}
              </Field>
            </div>
          </FieldGroup>
        </CardContent>

        <CardFooter className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-muted-foreground tabular-nums">
            Terakhir diperbarui: {formatDateTimeWib(lastUpdatedAt)}
          </p>
          <Button
            type="submit"
            disabled={isSaving}
            data-testid="save-contact-button"
          >
            {isSaving ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" strokeWidth={1.5} />
            )}
            {isSaving ? "Menyimpan..." : "Simpan Rekening & Kontak"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
