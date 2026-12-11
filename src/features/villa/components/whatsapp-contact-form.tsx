"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowUpRightIcon,
  CheckCircle2Icon,
  SendIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

interface WhatsAppContactFormProps {
  villaName: string;
  whatsappNumber: string;
  maxGuests: number;
}

export function WhatsAppContactForm({
  villaName,
  whatsappNumber,
  maxGuests,
}: WhatsAppContactFormProps) {
  const [fullName, setFullName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [stayPlan, setStayPlan] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{
    fullName?: string;
    message?: string;
    general?: string;
  }>({});
  const [readyWhatsAppUrl, setReadyWhatsAppUrl] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanName = fullName.trim();
    const cleanPhone = guestPhone.trim();
    const cleanStayPlan = stayPlan.trim();
    const cleanMessage = message.trim();

    const nextErrors: {
      fullName?: string;
      message?: string;
      general?: string;
    } = {};

    if (cleanName.length < 2) {
      nextErrors.fullName = "Masukkan nama lengkap Anda (minimal 2 karakter).";
    }
    if (cleanMessage.length < 5) {
      nextErrors.message = "Tulis pesan atau pertanyaan Anda terlebih dahulu.";
    }

    if (nextErrors.fullName || nextErrors.message) {
      setErrors(nextErrors);
      setReadyWhatsAppUrl(null);
      return;
    }

    const lines = [
      `Halo Admin ${villaName}, saya ingin menghubungi pengelola melalui website:`,
      "",
      `• Nama: ${cleanName}`,
    ];
    if (cleanPhone) {
      lines.push(`• No. HP/WA: ${cleanPhone}`);
    }
    if (cleanStayPlan) {
      lines.push(`• Rencana Menginap: ${cleanStayPlan}`);
    }
    lines.push("", "Pesan:", cleanMessage);

    try {
      const waUrl = buildWhatsAppUrl(whatsappNumber, lines.join("\n"));
      setErrors({});
      setReadyWhatsAppUrl(waUrl);
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } catch {
      setErrors({
        general:
          "Nomor WhatsApp pengelola belum tersedia. Silakan gunakan kontak lain yang tertera.",
      });
      setReadyWhatsAppUrl(null);
    }
  }

  return (
    <div
      data-testid="whatsapp-contact-form-card"
      className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 sm:p-8"
    >
      <div className="flex flex-col gap-1.5">
        <div className="inline-flex items-center gap-2 text-foreground">
          <SendIcon
            aria-hidden="true"
            strokeWidth={1.5}
            className="size-4 text-primary"
          />
          <h3 className="text-lg font-semibold tracking-tight">Hubungi Kami</h3>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Tulis pertanyaan Anda di sini — pesan akan langsung tersusun dan
          membuka chat WhatsApp pengelola {villaName}.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.fullName) || undefined}>
            <FieldLabel htmlFor="contact-full-name">
              Nama Lengkap <span className="text-destructive">*</span>
            </FieldLabel>
            <Input
              id="contact-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              maxLength={100}
              placeholder="Masukkan nama lengkap"
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                if (errors.fullName) {
                  setErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.fullName) || undefined}
              className="h-10 rounded-xl bg-secondary/45"
            />
            {errors.fullName ? <FieldError>{errors.fullName}</FieldError> : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="contact-phone">
              Nomor WhatsApp{" "}
              <span className="font-normal text-muted-foreground">
                (Opsional)
              </span>
            </FieldLabel>
            <Input
              id="contact-phone"
              name="guestPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={25}
              placeholder="08xxxxxxxxxx"
              value={guestPhone}
              onChange={(event) => setGuestPhone(event.target.value)}
              className="h-10 rounded-xl bg-secondary/45 tabular-nums"
            />
          </Field>
        </FieldGroup>

        <Field>
          <FieldLabel htmlFor="contact-stay-plan">
            Rencana Tanggal &amp; Tipe Kamar{" "}
            <span className="font-normal text-muted-foreground">
              (Opsional, maks. {maxGuests} tamu total)
            </span>
          </FieldLabel>
          <Input
            id="contact-stay-plan"
            name="stayPlan"
            type="text"
            maxLength={120}
            placeholder="Contoh: 20–22 Desember, Kamar Premier View (2 orang)"
            value={stayPlan}
            onChange={(event) => setStayPlan(event.target.value)}
            className="h-10 rounded-xl bg-secondary/45"
          />
        </Field>

        <Field data-invalid={Boolean(errors.message) || undefined}>
          <FieldLabel htmlFor="contact-message">
            Pesan <span className="text-destructive">*</span>
          </FieldLabel>
          <Textarea
            id="contact-message"
            name="message"
            rows={4}
            maxLength={1000}
            placeholder="Tulis pesan atau pertanyaan Anda di sini..."
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              if (errors.message) {
                setErrors((prev) => ({ ...prev, message: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.message) || undefined}
            className="rounded-xl bg-secondary/45"
          />
          {errors.message ? <FieldError>{errors.message}</FieldError> : null}
        </Field>

        {errors.general ? (
          <FieldError>{errors.general}</FieldError>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="mt-1 h-11 w-full rounded-full"
          data-testid="whatsapp-contact-submit"
        >
          <SendIcon data-icon="inline-start" strokeWidth={1.5} />
          Kirim Pesan via WhatsApp
        </Button>

        {readyWhatsAppUrl ? (
          <Alert className="rounded-xl border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground">
            <CheckCircle2Icon strokeWidth={1.5} />
            <AlertTitle>Pesan Siap Dikirim ke WhatsApp</AlertTitle>
            <AlertDescription className="flex flex-col gap-2 text-status-confirmed-foreground/90">
              <p>
                Jika jendela WhatsApp tidak terbuka otomatis, klik tombol di
                bawah ini.
              </p>
              <a
                href={readyWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-fit items-center gap-1 font-semibold underline underline-offset-4"
              >
                <span>Buka Chat WhatsApp Pengelola</span>
                <ArrowUpRightIcon strokeWidth={1.5} className="size-3.5" />
              </a>
            </AlertDescription>
          </Alert>
        ) : (
          <p className="text-center text-xs text-muted-foreground">
            Tidak ada data yang disimpan di server — pesan langsung diarahkan ke
            WhatsApp resmi pengelola.
          </p>
        )}
      </form>
    </div>
  );
}
