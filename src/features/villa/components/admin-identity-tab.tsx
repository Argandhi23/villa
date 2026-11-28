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
import { updateVillaIdentityAction } from "@/features/villa/admin-actions";
import type { AdminVillaSettings } from "@/features/villa/admin-types";
import { sanitizeExternalUrl } from "@/features/villa/villa-utils";
import { formatDateTimeWib } from "@/lib/format";

interface AdminIdentityTabProps {
  settings: AdminVillaSettings;
}

export function AdminIdentityTab({ settings }: AdminIdentityTabProps) {
  const router = useRouter();

  const [name, setName] = useState(settings.name);
  const [tagline, setTagline] = useState(settings.tagline);
  const [shortDescription, setShortDescription] = useState(
    settings.short_description
  );
  const [fullDescription, setFullDescription] = useState(
    settings.full_description
  );
  const [address, setAddress] = useState(settings.address);
  const [mapsUrl, setMapsUrl] = useState(settings.maps_url ?? "");
  const [maxGuests, setMaxGuests] = useState(String(settings.max_guests));
  const [bedrooms, setBedrooms] = useState(String(settings.bedrooms));
  const [bathrooms, setBathrooms] = useState(String(settings.bathrooms));

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [lastUpdatedAt, setLastUpdatedAt] = useState(settings.updated_at);

  const safePreviewMapsUrl = sanitizeExternalUrl(mapsUrl);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
    setIsSaving(true);

    const result = await updateVillaIdentityAction({
      name,
      tagline,
      shortDescription,
      fullDescription,
      address,
      mapsUrl,
      maxGuests,
      bedrooms,
      bathrooms,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSaving(false);
      return;
    }

    setLastUpdatedAt(result.data.updated_at);
    setSuccessMessage(
      "Identitas dan deskripsi villa berhasil disimpan. Perubahan langsung tayang di halaman publik."
    );
    setIsSaving(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="settings-identity-form"
      className="flex flex-col gap-5"
    >
      {errorMessage ? (
        <Alert variant="destructive" data-testid="settings-identity-error">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Gagal Menyimpan Identitas Villa</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {successMessage ? (
        <Alert
          data-testid="settings-identity-success"
          className="border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground *:data-[slot=alert-description]:text-status-confirmed-foreground/90"
        >
          <CheckCircle2Icon strokeWidth={1.5} />
          <AlertTitle>Perubahan Disimpan</AlertTitle>
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Identitas &amp; Cerita Properti</CardTitle>
          <CardDescription>
            Informasi ini tampil pada bagian hero beranda, metadata pencarian,
            serta seksi Tentang Villa di portal pelanggan.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
                <FieldLabel htmlFor="villa-name">Nama Villa</FieldLabel>
                <Input
                  id="villa-name"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Villa Pondok Rummi"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.name) || undefined}
                />
                {fieldErrors.name?.[0] ? (
                  <FieldError>{fieldErrors.name[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.tagline) || undefined}>
                <FieldLabel htmlFor="villa-tagline">Tagline Singkat</FieldLabel>
                <Input
                  id="villa-tagline"
                  name="tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Satu kalimat hangat di bawah judul beranda"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.tagline) || undefined}
                />
                {fieldErrors.tagline?.[0] ? (
                  <FieldError>{fieldErrors.tagline[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <Field
              data-invalid={Boolean(fieldErrors.shortDescription) || undefined}
            >
              <FieldLabel htmlFor="villa-short-description">
                Deskripsi Singkat
              </FieldLabel>
              <Textarea
                id="villa-short-description"
                name="shortDescription"
                rows={3}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Ringkasan properti untuk pengantar beranda dan cuplikan mesin pencari"
                disabled={isSaving}
                aria-invalid={
                  Boolean(fieldErrors.shortDescription) || undefined
                }
              />
              <FieldDescription className="tabular-nums">
                {shortDescription.trim().length} / 400 karakter.
              </FieldDescription>
              {fieldErrors.shortDescription?.[0] ? (
                <FieldError>{fieldErrors.shortDescription[0]}</FieldError>
              ) : null}
            </Field>

            <Field
              data-invalid={Boolean(fieldErrors.fullDescription) || undefined}
            >
              <FieldLabel htmlFor="villa-full-description">
                Deskripsi Lengkap
              </FieldLabel>
              <Textarea
                id="villa-full-description"
                name="fullDescription"
                rows={6}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                placeholder="Ceritakan suasana, ruang utama, dan pengalaman menginap di villa"
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.fullDescription) || undefined}
              />
              <FieldDescription>
                Pisahkan paragraf dengan satu baris kosong agar tampil rapi di
                halaman beranda.
              </FieldDescription>
              {fieldErrors.fullDescription?.[0] ? (
                <FieldError>{fieldErrors.fullDescription[0]}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Lokasi &amp; Kapasitas Unit</CardTitle>
          <CardDescription>
            Kapasitas maksimal tamu digunakan langsung sebagai batas input pada
            formulir pemesanan online.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.address) || undefined}>
              <FieldLabel htmlFor="villa-address">Alamat Lengkap</FieldLabel>
              <Textarea
                id="villa-address"
                name="address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Pondok Rummi Asri No. 18, Cisarua, Kabupaten Bogor, Jawa Barat"
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.address) || undefined}
              />
              {fieldErrors.address?.[0] ? (
                <FieldError>{fieldErrors.address[0]}</FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.mapsUrl) || undefined}>
              <FieldLabel htmlFor="villa-maps-url">
                Tautan Google Maps (Opsional)
              </FieldLabel>
              <Input
                id="villa-maps-url"
                name="mapsUrl"
                type="url"
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                placeholder="https://maps.google.com/?q=..."
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.mapsUrl) || undefined}
              />
              <FieldDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Hanya menerima tautan berawalan https:// atau http://.
                </span>
                {safePreviewMapsUrl ? (
                  <a
                    href={safePreviewMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Uji tautan peta
                    <ArrowUpRightIcon strokeWidth={1.5} className="size-3.5" />
                  </a>
                ) : null}
              </FieldDescription>
              {fieldErrors.mapsUrl?.[0] ? (
                <FieldError>{fieldErrors.mapsUrl[0]}</FieldError>
              ) : null}
            </Field>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <Field data-invalid={Boolean(fieldErrors.maxGuests) || undefined}>
                <FieldLabel htmlFor="villa-max-guests">
                  Kapasitas Maksimal Tamu
                </FieldLabel>
                <Input
                  id="villa-max-guests"
                  name="maxGuests"
                  type="number"
                  min={1}
                  max={50}
                  value={maxGuests}
                  onChange={(e) => setMaxGuests(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.maxGuests) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription>Rentang 1 hingga 50 orang.</FieldDescription>
                {fieldErrors.maxGuests?.[0] ? (
                  <FieldError>{fieldErrors.maxGuests[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.bedrooms) || undefined}>
                <FieldLabel htmlFor="villa-bedrooms">
                  Jumlah Kamar Tidur
                </FieldLabel>
                <Input
                  id="villa-bedrooms"
                  name="bedrooms"
                  type="number"
                  min={1}
                  max={30}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.bedrooms) || undefined}
                  className="tabular-nums"
                />
                {fieldErrors.bedrooms?.[0] ? (
                  <FieldError>{fieldErrors.bedrooms[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.bathrooms) || undefined}>
                <FieldLabel htmlFor="villa-bathrooms">
                  Jumlah Kamar Mandi
                </FieldLabel>
                <Input
                  id="villa-bathrooms"
                  name="bathrooms"
                  type="number"
                  min={1}
                  max={30}
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.bathrooms) || undefined}
                  className="tabular-nums"
                />
                {fieldErrors.bathrooms?.[0] ? (
                  <FieldError>{fieldErrors.bathrooms[0]}</FieldError>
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
            data-testid="save-identity-button"
          >
            {isSaving ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" strokeWidth={1.5} />
            )}
            {isSaving ? "Menyimpan..." : "Simpan Identitas & Deskripsi"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
