"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  UserCogIcon,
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { updateCustomerAction } from "@/features/customers/actions";
import { formatWhatsappDisplay } from "@/lib/phone";

interface AdminCustomerEditFormProps {
  customerId: string;
  whatsappNumber: string;
  initialFullName: string;
  initialEmail: string | null;
  initialAddress: string | null;
  initialInternalNotes: string | null;
}

export function AdminCustomerEditForm({
  customerId,
  whatsappNumber,
  initialFullName,
  initialEmail,
  initialAddress,
  initialInternalNotes,
}: AdminCustomerEditFormProps) {
  const router = useRouter();
  const [savedBaseline, setSavedBaseline] = useState({
    fullName: initialFullName,
    email: initialEmail ?? "",
    address: initialAddress ?? "",
    internalNotes: initialInternalNotes ?? "",
  });

  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail ?? "");
  const [address, setAddress] = useState(initialAddress ?? "");
  const [internalNotes, setInternalNotes] = useState(
    initialInternalNotes ?? ""
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [savedFeedback, setSavedFeedback] = useState(false);

  const hasChanges =
    fullName.trim() !== savedBaseline.fullName.trim() ||
    email.trim() !== savedBaseline.email.trim() ||
    address.trim() !== savedBaseline.address.trim() ||
    internalNotes.trim() !== savedBaseline.internalNotes.trim();

  function clearFeedbackOnEdit() {
    if (savedFeedback) setSavedFeedback(false);
    if (errorMessage) setErrorMessage(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setSavedFeedback(false);
    setIsSaving(true);

    const result = await updateCustomerAction({
      customerId,
      fullName,
      email,
      address,
      internalNotes,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSaving(false);
      return;
    }

    const nextBaseline = {
      fullName: result.data.full_name,
      email: result.data.email ?? "",
      address: result.data.address ?? "",
      internalNotes: result.data.internal_notes ?? "",
    };
    setSavedBaseline(nextBaseline);
    setFullName(nextBaseline.fullName);
    setEmail(nextBaseline.email);
    setAddress(nextBaseline.address);
    setInternalNotes(nextBaseline.internalNotes);
    setSavedFeedback(true);
    setIsSaving(false);
    router.refresh();
  }

  return (
    <Card data-testid="admin-customer-edit-card">
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <UserCogIcon
            strokeWidth={1.5}
            className="size-4 text-primary"
            aria-hidden="true"
          />
          <span>Informasi &amp; Catatan Pelanggan</span>
        </CardTitle>
        <CardDescription>
          Perbarui nama lengkap, email, alamat domisili, serta catatan internal
          pengelola untuk tamu ini.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form
          onSubmit={handleSubmit}
          noValidate
          data-testid="admin-customer-edit-form"
          className="flex flex-col gap-5"
        >
          {errorMessage ? (
            <Alert variant="destructive" data-testid="customer-edit-error">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Menyimpan Perubahan</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {savedFeedback ? (
            <Alert data-testid="customer-edit-success">
              <CheckCircle2Icon strokeWidth={1.5} className="text-primary" />
              <AlertTitle>Profil Pelanggan Diperbarui</AlertTitle>
              <AlertDescription>
                Perubahan data dan catatan internal pelanggan telah tersimpan.
              </AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup className="gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.fullName) || undefined}>
                <FieldLabel htmlFor="customer-full-name">
                  Nama Lengkap
                </FieldLabel>
                <Input
                  id="customer-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearFeedbackOnEdit();
                  }}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.fullName) || undefined}
                  placeholder="Nama lengkap pelanggan"
                  data-testid="customer-input-fullname"
                />
                {fieldErrors.fullName?.[0] ? (
                  <FieldError>{fieldErrors.fullName[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-disabled>
                <FieldLabel htmlFor="customer-whatsapp-readonly">
                  Nomor WhatsApp
                </FieldLabel>
                <Input
                  id="customer-whatsapp-readonly"
                  type="text"
                  value={formatWhatsappDisplay(whatsappNumber)}
                  disabled
                  readOnly
                  className="tabular-nums"
                />
                <FieldDescription>
                  Identitas unik pelanggan yang terhubung dengan pelacakan
                  pesanan tamu (tidak dapat diubah langsung).
                </FieldDescription>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.email) || undefined}>
                <FieldLabel htmlFor="customer-email">
                  Email (Opsional)
                </FieldLabel>
                <Input
                  id="customer-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFeedbackOnEdit();
                  }}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.email) || undefined}
                  placeholder="nama@contoh.id"
                  data-testid="customer-input-email"
                />
                {fieldErrors.email?.[0] ? (
                  <FieldError>{fieldErrors.email[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.address) || undefined}>
                <FieldLabel htmlFor="customer-address">
                  Alamat (Opsional)
                </FieldLabel>
                <Input
                  id="customer-address"
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    clearFeedbackOnEdit();
                  }}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.address) || undefined}
                  placeholder="Kota atau alamat lengkap pelanggan"
                  data-testid="customer-input-address"
                />
                {fieldErrors.address?.[0] ? (
                  <FieldError>{fieldErrors.address[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <Field
              data-invalid={Boolean(fieldErrors.internalNotes) || undefined}
            >
              <FieldLabel htmlFor="customer-internal-notes">
                Catatan Internal Pengelola (Opsional)
              </FieldLabel>
              <Textarea
                id="customer-internal-notes"
                rows={4}
                value={internalNotes}
                onChange={(e) => {
                  setInternalNotes(e.target.value);
                  clearFeedbackOnEdit();
                }}
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.internalNotes) || undefined}
                placeholder="Tambahkan preferensi tamu, status pelanggan langganan, atau catatan operasional internal..."
                data-testid="customer-input-notes"
              />
              <FieldDescription>
                Hanya terlihat oleh pengelola Villa Pondok Rummi dan tidak
                ditampilkan kepada tamu.
              </FieldDescription>
              {fieldErrors.internalNotes?.[0] ? (
                <FieldError>{fieldErrors.internalNotes[0]}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="default"
              disabled={isSaving || !hasChanges}
              data-testid="customer-edit-submit"
            >
              {isSaving ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Perubahan"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
