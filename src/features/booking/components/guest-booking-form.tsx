"use client";

import Link from "next/link";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  MessageCircleIcon,
  UserRoundIcon,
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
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
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import type { PublicVillaBookingSettings } from "@/features/availability/types";
import type { PublicVillaRoom } from "@/features/villa/types";
import type { ActionErrorCode } from "@/types/action";

export interface GuestFormValues {
  fullName: string;
  whatsapp: string;
  email: string;
  guestCount: number;
  specialRequests: string;
  agreePolicy: boolean;
  website: string;
}

interface GuestBookingFormProps {
  formId: string;
  settings: PublicVillaBookingSettings;
  selectedRoom?: PublicVillaRoom | null;
  values: GuestFormValues;
  fieldErrors: Record<string, string[]>;
  serverError: { code: ActionErrorCode; message: string } | null;
  hasValidDates: boolean;
  isSubmitting: boolean;
  onChangeField: <K extends keyof GuestFormValues>(
    key: K,
    value: GuestFormValues[K]
  ) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function GuestBookingForm({
  formId,
  settings,
  selectedRoom = null,
  values,
  fieldErrors,
  serverError,
  hasValidDates,
  isSubmitting,
  onChangeField,
  onSubmit,
}: GuestBookingFormProps) {
  const maxGuests = selectedRoom?.max_guests ?? settings.max_guests;
  const guestOptions = Array.from({ length: maxGuests }, (_, idx) => {
    const count = idx + 1;
    return {
      value: String(count),
      label: `${count} orang`,
    };
  });

  const adminWaFallbackUrl = (() => {
    try {
      return buildWhatsAppUrl(
        settings.whatsapp_number,
        `Halo Admin ${settings.name}, saya butuh bantuan terkait pemesanan di website.`
      );
    } catch {
      return null;
    }
  })();

  const fullNameError = fieldErrors.fullName?.[0];
  const whatsappError = fieldErrors.whatsapp?.[0];
  const emailError = fieldErrors.email?.[0];
  const guestCountError = fieldErrors.guestCount?.[0];
  const specialRequestsError = fieldErrors.specialRequests?.[0];
  const agreePolicyError = fieldErrors.agreePolicy?.[0];

  return (
    <Card className="rounded-2xl">
      <CardHeader className="border-b border-border">
        <CardTitle as="h2" className="flex items-center gap-2">
          <UserRoundIcon
            strokeWidth={1.5}
            className="size-4 text-primary"
            aria-hidden="true"
          />
          <span>Data Tamu</span>
        </CardTitle>
        <CardDescription>
          Isi data pemesan dengan benar. Nomor WhatsApp digunakan untuk
          verifikasi pada halaman Cek Pesanan.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form
          id={formId}
          onSubmit={onSubmit}
          noValidate
          className="flex flex-col gap-6"
        >
          {/* Hidden Honeypot Anti-Spam (tidak terlihat oleh pengguna manusia) */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed -left-[9999px] top-auto size-px overflow-hidden opacity-0"
          >
            <label htmlFor="booking-website-hp">Website</label>
            <input
              id="booking-website-hp"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={values.website}
              onChange={(event) => onChangeField("website", event.target.value)}
            />
          </div>

          {serverError ? (
            <Alert variant="destructive" data-testid="booking-server-error">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>
                {serverError.code === "DATE_CONFLICT"
                  ? "Tanggal Tidak Lagi Tersedia"
                  : serverError.code === "ACTIVE_HOLD_EXISTS"
                    ? "Masih Ada Pesanan Menunggu Pembayaran"
                    : serverError.code === "RATE_LIMITED"
                      ? "Batas Percobaan Tercapai"
                      : "Pemesanan Belum Dapat Diproses"}
              </AlertTitle>
              <AlertDescription className="flex flex-col gap-3">
                <p>{serverError.message}</p>
                {serverError.code === "ACTIVE_HOLD_EXISTS" ? (
                  <div>
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link href="/cek-pesanan" prefetch={false} />}
                      nativeButton={false}
                    >
                      Buka Halaman Cek Pesanan
                      <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                    </Button>
                  </div>
                ) : null}
                {serverError.code === "RATE_LIMITED" && adminWaFallbackUrl ? (
                  <div>
                    <Button
                      variant="outline"
                      size="sm"
                      render={
                        <a
                          href={adminWaFallbackUrl}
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
          ) : null}

          <FieldGroup>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field
                data-invalid={Boolean(fullNameError) || undefined}
                data-disabled={isSubmitting || undefined}
              >
                <FieldLabel htmlFor="booking-full-name">
                  Nama Lengkap <span className="text-destructive">*</span>
                </FieldLabel>
                <Input
                  id="booking-full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Contoh: Budi Santoso"
                  maxLength={120}
                  required
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fullNameError) || undefined}
                  value={values.fullName}
                  onChange={(event) =>
                    onChangeField("fullName", event.target.value)
                  }
                />
                {fullNameError ? (
                  <FieldError>{fullNameError}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(whatsappError) || undefined}
                data-disabled={isSubmitting || undefined}
              >
                <FieldLabel htmlFor="booking-whatsapp">
                  Nomor WhatsApp <span className="text-destructive">*</span>
                </FieldLabel>
                <Input
                  id="booking-whatsapp"
                  name="whatsapp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="Contoh: 081234567890"
                  required
                  disabled={isSubmitting}
                  aria-invalid={Boolean(whatsappError) || undefined}
                  value={values.whatsapp}
                  onChange={(event) =>
                    onChangeField("whatsapp", event.target.value)
                  }
                />
                {whatsappError ? (
                  <FieldError>{whatsappError}</FieldError>
                ) : (
                  <FieldDescription>
                    Format 08..., +628..., atau 628... (aktif di WhatsApp).
                  </FieldDescription>
                )}
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field
                data-invalid={Boolean(emailError) || undefined}
                data-disabled={isSubmitting || undefined}
              >
                <FieldLabel htmlFor="booking-email">
                  Email{" "}
                  <span className="font-normal text-muted-foreground">
                    (Opsional)
                  </span>
                </FieldLabel>
                <Input
                  id="booking-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  maxLength={160}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(emailError) || undefined}
                  value={values.email}
                  onChange={(event) =>
                    onChangeField("email", event.target.value)
                  }
                />
                {emailError ? <FieldError>{emailError}</FieldError> : null}
              </Field>

              <Field
                data-invalid={Boolean(guestCountError) || undefined}
                data-disabled={isSubmitting || undefined}
              >
                <FieldLabel htmlFor="booking-guest-count">
                  Jumlah Tamu <span className="text-destructive">*</span>
                </FieldLabel>
                <Select
                  items={guestOptions}
                  value={String(values.guestCount)}
                  onValueChange={(nextValue) => {
                    if (nextValue) {
                      onChangeField("guestCount", Number(nextValue));
                    }
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    id="booking-guest-count"
                    className="w-full tabular-nums"
                    aria-invalid={Boolean(guestCountError) || undefined}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {guestOptions.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="tabular-nums"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {guestCountError ? (
                  <FieldError>{guestCountError}</FieldError>
                ) : (
                  <FieldDescription className="tabular-nums">
                    Kapasitas maksimal {maxGuests} tamu untuk{" "}
                    {selectedRoom?.name ?? settings.name}.
                  </FieldDescription>
                )}
              </Field>
            </div>

            <Field
              data-invalid={Boolean(specialRequestsError) || undefined}
              data-disabled={isSubmitting || undefined}
            >
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="booking-special-requests">
                  Permintaan Khusus{" "}
                  <span className="font-normal text-muted-foreground">
                    (Opsional)
                  </span>
                </FieldLabel>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {values.specialRequests.length}/500
                </span>
              </div>
              <Textarea
                id="booking-special-requests"
                name="specialRequests"
                placeholder="Contoh: Perkiraan tiba pukul 15.30 WIB, membawa rombongan keluarga..."
                maxLength={500}
                rows={3}
                disabled={isSubmitting}
                aria-invalid={Boolean(specialRequestsError) || undefined}
                value={values.specialRequests}
                onChange={(event) =>
                  onChangeField("specialRequests", event.target.value)
                }
              />
              {specialRequestsError ? (
                <FieldError>{specialRequestsError}</FieldError>
              ) : (
                <FieldDescription>
                  Permintaan khusus akan kami usahakan sesuai kesiapan villa.
                </FieldDescription>
              )}
            </Field>
          </FieldGroup>

          {/* Ringkasan Kebijakan Pemesanan & Pembatalan */}
          <div className="-mx-(--card-spacing) flex flex-col gap-3.5 border-y border-border bg-secondary/40 px-(--card-spacing) py-4 text-xs leading-relaxed text-muted-foreground">
            <div className="flex max-w-[54ch] flex-col gap-1">
              <p className="font-semibold text-foreground">
                Kebijakan Pemesanan
              </p>
              <p className="whitespace-pre-line">{settings.booking_policy}</p>
            </div>
            <Separator />
            <div className="flex max-w-[54ch] flex-col gap-1">
              <p className="font-semibold text-foreground">
                Kebijakan Pembatalan &amp; Perubahan Jadwal
              </p>
              <p className="whitespace-pre-line">
                {settings.cancellation_policy}
              </p>
            </div>
          </div>

          <Field
            orientation="horizontal"
            data-invalid={Boolean(agreePolicyError) || undefined}
            data-disabled={isSubmitting || undefined}
          >
            <Checkbox
              id="booking-agree-policy"
              data-testid="booking-agree-policy-control"
              checked={values.agreePolicy}
              disabled={isSubmitting}
              aria-invalid={Boolean(agreePolicyError) || undefined}
              onCheckedChange={(checked) =>
                onChangeField("agreePolicy", checked === true)
              }
            />
            <FieldContent>
              <FieldLabel
                htmlFor="booking-agree-policy"
                className="cursor-pointer font-normal text-foreground"
              >
                Saya telah membaca dan menyetujui kebijakan pemesanan serta
                pembatalan {settings.name}.
              </FieldLabel>
              {agreePolicyError ? (
                <FieldError>{agreePolicyError}</FieldError>
              ) : null}
            </FieldContent>
          </Field>

          {/* Tombol Submit untuk Mobile (< lg); desktop memakai tombol di sticky summary card */}
          <div className="flex flex-col gap-2 lg:hidden">
            <Button
              type="submit"
              size="lg"
              className="w-full rounded-full"
              disabled={isSubmitting || !hasValidDates}
            >
              {isSubmitting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Memproses Pemesanan...
                </>
              ) : (
                <>
                  Ajukan Pemesanan
                  <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                </>
              )}
            </Button>
            {!hasValidDates ? (
              <p className="text-center text-xs text-muted-foreground">
                Pilih tanggal check-in dan check-out pada kalender di atas
                terlebih dahulu.
              </p>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
