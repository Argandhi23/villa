"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircleIcon, CheckCircle2Icon, SaveIcon } from "lucide-react";
import { cn } from "cn";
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
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { updateVillaPricingPolicyAction } from "@/features/villa/admin-actions";
import {
  normalizeWeekendNights,
  WEEKDAY_OPTIONS,
} from "@/features/villa/admin-schemas";
import type { AdminVillaSettings } from "@/features/villa/admin-types";
import {
  formatWeekdayScheduleNote,
  formatWeekendScheduleNote,
  getIndonesianTimeZoneAbbr,
} from "@/features/villa/villa-utils";
import { formatDateTimeWib, formatRupiah } from "@/lib/format";

interface AdminPricingPolicyTabProps {
  settings: AdminVillaSettings;
}

function parseSafeNumber(raw: string): number {
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
}

function normalizeTimeInput(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.length >= 5 ? trimmed.slice(0, 5) : trimmed;
}

export function AdminPricingPolicyTab({
  settings,
}: AdminPricingPolicyTabProps) {
  const router = useRouter();

  const [weekdayPrice, setWeekdayPrice] = useState(
    String(settings.weekday_price)
  );
  const [weekendPrice, setWeekendPrice] = useState(
    String(settings.weekend_price)
  );
  const [weekendNights, setWeekendNights] = useState<number[]>(() =>
    normalizeWeekendNights(settings.weekend_nights)
  );
  const [dpPercentage, setDpPercentage] = useState(
    String(settings.dp_percentage)
  );
  const [holdHours, setHoldHours] = useState(String(settings.hold_hours));
  const [maxNightsOnline, setMaxNightsOnline] = useState(
    String(settings.max_nights_online)
  );
  const [checkInTime, setCheckInTime] = useState(
    normalizeTimeInput(settings.check_in_time)
  );
  const [checkOutTime, setCheckOutTime] = useState(
    normalizeTimeInput(settings.check_out_time)
  );
  const [bookingPolicy, setBookingPolicy] = useState(settings.booking_policy);
  const [cancellationPolicy, setCancellationPolicy] = useState(
    settings.cancellation_policy
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [lastUpdatedAt, setLastUpdatedAt] = useState(settings.updated_at);

  const tzAbbr = getIndonesianTimeZoneAbbr(settings.timezone);
  const numericWeekday = parseSafeNumber(weekdayPrice);
  const numericWeekend = parseSafeNumber(weekendPrice);
  const numericDp = Math.min(100, Math.max(10, parseSafeNumber(dpPercentage)));
  const estimatedWeekdayDp = Math.round((numericWeekday * numericDp) / 100);
  const estimatedWeekendDp = Math.round((numericWeekend * numericDp) / 100);

  function toggleWeekendNight(dayIndex: number) {
    setWeekendNights((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.filter((item) => item !== dayIndex);
      }
      return normalizeWeekendNights([...prev, dayIndex]);
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
    setIsSaving(true);

    const result = await updateVillaPricingPolicyAction({
      weekdayPrice,
      weekendPrice,
      weekendNights,
      dpPercentage,
      holdHours,
      maxNightsOnline,
      checkInTime: normalizeTimeInput(checkInTime),
      checkOutTime: normalizeTimeInput(checkOutTime),
      bookingPolicy,
      cancellationPolicy,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSaving(false);
      return;
    }

    setLastUpdatedAt(result.data.updated_at);
    setSuccessMessage(
      "Tarif dan kebijakan pemesanan berhasil disimpan. Pemesanan baru otomatis mengikuti ketentuan terbaru."
    );
    setIsSaving(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="settings-pricing-form"
      className="flex flex-col gap-5"
    >
      {errorMessage ? (
        <Alert variant="destructive" data-testid="settings-pricing-error">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Gagal Menyimpan Tarif &amp; Kebijakan</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {successMessage ? (
        <Alert
          data-testid="settings-pricing-success"
          className="border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground *:data-[slot=alert-description]:text-status-confirmed-foreground/90"
        >
          <CheckCircle2Icon strokeWidth={1.5} />
          <AlertTitle>Perubahan Disimpan</AlertTitle>
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Tarif Dasar Per Malam</CardTitle>
          <CardDescription>
            Perubahan tarif hanya berlaku untuk pemesanan baru dan tidak
            mengubah snapshot harga pada pemesanan yang sudah tercatat.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field
                data-invalid={Boolean(fieldErrors.weekdayPrice) || undefined}
              >
                <FieldLabel htmlFor="villa-weekday-price">
                  Tarif Hari Kerja / Weekday (Rp)
                </FieldLabel>
                <Input
                  id="villa-weekday-price"
                  name="weekdayPrice"
                  type="number"
                  min={0}
                  step={50000}
                  value={weekdayPrice}
                  onChange={(e) => setWeekdayPrice(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.weekdayPrice) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription className="tabular-nums">
                  Pratinjau:{" "}
                  <span className="font-medium text-foreground">
                    {formatRupiah(numericWeekday)}
                  </span>{" "}
                  / malam ({formatWeekdayScheduleNote(weekendNights)}).
                </FieldDescription>
                {fieldErrors.weekdayPrice?.[0] ? (
                  <FieldError>{fieldErrors.weekdayPrice[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors.weekendPrice) || undefined}
              >
                <FieldLabel htmlFor="villa-weekend-price">
                  Tarif Akhir Pekan / Weekend (Rp)
                </FieldLabel>
                <Input
                  id="villa-weekend-price"
                  name="weekendPrice"
                  type="number"
                  min={0}
                  step={50000}
                  value={weekendPrice}
                  onChange={(e) => setWeekendPrice(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.weekendPrice) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription className="tabular-nums">
                  Pratinjau:{" "}
                  <span className="font-medium text-foreground">
                    {formatRupiah(numericWeekend)}
                  </span>{" "}
                  / malam ({formatWeekendScheduleNote(weekendNights)}).
                </FieldDescription>
                {fieldErrors.weekendPrice?.[0] ? (
                  <FieldError>{fieldErrors.weekendPrice[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <FieldSet>
              <FieldLegend variant="label">
                Pilihan Malam Akhir Pekan (Weekend)
              </FieldLegend>
              <FieldDescription>
                Pilih hari malam menginap yang dikenakan tarif akhir pekan.
                Default standar: Jumat &amp; Sabtu.
              </FieldDescription>

              <div
                role="group"
                aria-label="Pilih hari malam akhir pekan"
                className="flex flex-wrap gap-2"
              >
                {WEEKDAY_OPTIONS.map((day) => {
                  const isSelected = weekendNights.includes(day.dayIndex);
                  return (
                    <button
                      key={day.dayIndex}
                      type="button"
                      disabled={isSaving}
                      aria-pressed={isSelected}
                      data-testid={`weekend-day-${day.dayIndex}`}
                      onClick={() => toggleWeekendNight(day.dayIndex)}
                      className={cn(
                        "inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors duration-150 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 disabled:pointer-events-none disabled:opacity-50",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
                          : "border-border bg-card text-foreground hover:bg-secondary"
                      )}
                    >
                      <span className="sm:hidden">{day.shortLabel}</span>
                      <span className="hidden sm:inline">{day.fullLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-md border border-border bg-secondary/50 px-3.5 py-2.5 text-xs text-muted-foreground">
                <span>
                  Tarif akhir pekan aktif:{" "}
                  <strong className="font-medium text-foreground">
                    {formatWeekendScheduleNote(weekendNights)}
                  </strong>
                  . Tarif hari kerja:{" "}
                  <strong className="font-medium text-foreground">
                    {formatWeekdayScheduleNote(weekendNights)}
                  </strong>
                  .
                </span>
              </div>

              {fieldErrors.weekendNights?.[0] ? (
                <FieldError>{fieldErrors.weekendNights[0]}</FieldError>
              ) : null}
            </FieldSet>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Uang Muka (DP), Batas Hold &amp; Jam Operasional</CardTitle>
          <CardDescription>
            Mengatur persentase minimal DP, masa tunggu transfer otomatis,
            batas menginap online, serta jam check-in dan check-out.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <Field
                data-invalid={Boolean(fieldErrors.dpPercentage) || undefined}
              >
                <FieldLabel htmlFor="villa-dp-percentage">
                  Persentase Minimal DP (%)
                </FieldLabel>
                <Input
                  id="villa-dp-percentage"
                  name="dpPercentage"
                  type="number"
                  min={10}
                  max={100}
                  value={dpPercentage}
                  onChange={(e) => setDpPercentage(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.dpPercentage) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription className="tabular-nums">
                  10%–100%. Estimasi DP 1 malam:{" "}
                  {formatRupiah(estimatedWeekdayDp)} (weekday) /{" "}
                  {formatRupiah(estimatedWeekendDp)} (weekend).
                </FieldDescription>
                {fieldErrors.dpPercentage?.[0] ? (
                  <FieldError>{fieldErrors.dpPercentage[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.holdHours) || undefined}>
                <FieldLabel htmlFor="villa-hold-hours">
                  Batas Tahan Jadwal (Jam)
                </FieldLabel>
                <Input
                  id="villa-hold-hours"
                  name="holdHours"
                  type="number"
                  min={1}
                  max={168}
                  value={holdHours}
                  onChange={(e) => setHoldHours(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.holdHours) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription>
                  Rentang 1–168 jam sebelum pesanan tanpa bukti hangus otomatis.
                </FieldDescription>
                {fieldErrors.holdHours?.[0] ? (
                  <FieldError>{fieldErrors.holdHours[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors.maxNightsOnline) || undefined}
              >
                <FieldLabel htmlFor="villa-max-nights">
                  Maksimal Menginap Online (Malam)
                </FieldLabel>
                <Input
                  id="villa-max-nights"
                  name="maxNightsOnline"
                  type="number"
                  min={1}
                  max={90}
                  value={maxNightsOnline}
                  onChange={(e) => setMaxNightsOnline(e.target.value)}
                  disabled={isSaving}
                  aria-invalid={
                    Boolean(fieldErrors.maxNightsOnline) || undefined
                  }
                  className="tabular-nums"
                />
                <FieldDescription>
                  Rentang 1–90 malam per pemesanan mandiri dari website.
                </FieldDescription>
                {fieldErrors.maxNightsOnline?.[0] ? (
                  <FieldError>{fieldErrors.maxNightsOnline[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field
                data-invalid={Boolean(fieldErrors.checkInTime) || undefined}
              >
                <FieldLabel htmlFor="villa-check-in-time">
                  Jam Check-in ({tzAbbr})
                </FieldLabel>
                <Input
                  id="villa-check-in-time"
                  name="checkInTime"
                  type="time"
                  step={60}
                  value={checkInTime}
                  onChange={(e) =>
                    setCheckInTime(normalizeTimeInput(e.target.value))
                  }
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.checkInTime) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription>
                  Format 24 jam HH:MM, contoh: 14:00.
                </FieldDescription>
                {fieldErrors.checkInTime?.[0] ? (
                  <FieldError>{fieldErrors.checkInTime[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors.checkOutTime) || undefined}
              >
                <FieldLabel htmlFor="villa-check-out-time">
                  Jam Check-out ({tzAbbr})
                </FieldLabel>
                <Input
                  id="villa-check-out-time"
                  name="checkOutTime"
                  type="time"
                  step={60}
                  value={checkOutTime}
                  onChange={(e) =>
                    setCheckOutTime(normalizeTimeInput(e.target.value))
                  }
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.checkOutTime) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription>
                  Format 24 jam HH:MM, contoh: 12:00.
                </FieldDescription>
                {fieldErrors.checkOutTime?.[0] ? (
                  <FieldError>{fieldErrors.checkOutTime[0]}</FieldError>
                ) : null}
              </Field>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Kebijakan Pemesanan &amp; Pembatalan</CardTitle>
          <CardDescription>
            Ditampilkan di halaman Beranda, Galeri, dan ringkasan persetujuan
            pada halaman Booking. Tulis satu ketentuan per baris agar tersusun
            rapi sebagai daftar bernomor.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <Field
              data-invalid={Boolean(fieldErrors.bookingPolicy) || undefined}
            >
              <FieldLabel htmlFor="villa-booking-policy">
                Kebijakan Pemesanan &amp; Menginap
              </FieldLabel>
              <Textarea
                id="villa-booking-policy"
                name="bookingPolicy"
                rows={6}
                value={bookingPolicy}
                onChange={(e) => setBookingPolicy(e.target.value)}
                disabled={isSaving}
                aria-invalid={Boolean(fieldErrors.bookingPolicy) || undefined}
              />
              {fieldErrors.bookingPolicy?.[0] ? (
                <FieldError>{fieldErrors.bookingPolicy[0]}</FieldError>
              ) : null}
            </Field>

            <Field
              data-invalid={
                Boolean(fieldErrors.cancellationPolicy) || undefined
              }
            >
              <FieldLabel htmlFor="villa-cancellation-policy">
                Kebijakan Perubahan Jadwal &amp; Pembatalan
              </FieldLabel>
              <Textarea
                id="villa-cancellation-policy"
                name="cancellationPolicy"
                rows={5}
                value={cancellationPolicy}
                onChange={(e) => setCancellationPolicy(e.target.value)}
                disabled={isSaving}
                aria-invalid={
                  Boolean(fieldErrors.cancellationPolicy) || undefined
                }
              />
              {fieldErrors.cancellationPolicy?.[0] ? (
                <FieldError>{fieldErrors.cancellationPolicy[0]}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>
        </CardContent>

        <CardFooter className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-muted-foreground tabular-nums">
            Terakhir diperbarui: {formatDateTimeWib(lastUpdatedAt)}
          </p>
          <Button
            type="submit"
            disabled={isSaving}
            data-testid="save-pricing-button"
          >
            {isSaving ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SaveIcon data-icon="inline-start" strokeWidth={1.5} />
            )}
            {isSaving ? "Menyimpan..." : "Simpan Tarif & Kebijakan"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
