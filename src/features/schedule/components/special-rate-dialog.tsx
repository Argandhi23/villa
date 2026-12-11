"use client";

import { useMemo, useState } from "react";
import { AlertCircleIcon, TagIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import { diffDaysIso } from "@/features/availability/calendar-utils";
import { upsertSpecialRatesAction } from "@/features/schedule/actions";
import { MAX_SPECIAL_RATE_RANGE_DAYS } from "@/features/schedule/schemas";
import type { PublicVillaRoom } from "@/features/villa/types";
import {
  formatDateId,
  formatRupiah,
  parseIsoDateStrict,
} from "@/lib/format";

const ALL_ROOMS_VALUE = "all";

interface SpecialRateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialStartDate: string;
  initialEndDate?: string;
  initialPrice?: number;
  initialLabel?: string;
  initialRoomId?: string | null;
  rooms?: PublicVillaRoom[];
  editingExisting?: boolean;
  weekdayPrice: number;
  weekendPrice: number;
}

export function SpecialRateDialog({
  open,
  onOpenChange,
  initialStartDate,
  initialEndDate,
  initialPrice,
  initialLabel,
  initialRoomId = null,
  rooms = [],
  editingExisting = false,
  weekdayPrice,
  weekendPrice,
}: SpecialRateDialogProps) {
  const [roomId, setRoomId] = useState<string>(
    initialRoomId ?? ALL_ROOMS_VALUE
  );
  const [mode, setMode] = useState<"single" | "range">(
    initialEndDate && initialEndDate > initialStartDate ? "range" : "single"
  );
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate ?? initialStartDate);
  const [nightlyPrice, setNightlyPrice] = useState(
    initialPrice !== undefined ? String(initialPrice) : String(weekendPrice)
  );
  const [label, setLabel] = useState(initialLabel ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const parsedPrice = Number(nightlyPrice);
  const hasValidPrice =
    nightlyPrice.trim() !== "" &&
    Number.isInteger(parsedPrice) &&
    parsedPrice >= 0;

  const targetDaysCount = useMemo(() => {
    if (!parseIsoDateStrict(startDate)) {
      return 0;
    }
    if (mode === "single") {
      return 1;
    }
    if (!parseIsoDateStrict(endDate)) {
      return 0;
    }
    const diff = diffDaysIso(startDate, endDate);
    return diff >= 0 ? diff + 1 : 0;
  }, [mode, startDate, endDate]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setIsSubmitting(true);

    const result = await upsertSpecialRatesAction({
      roomId: roomId === ALL_ROOMS_VALUE ? "" : roomId,
      mode,
      startDate,
      endDate: mode === "range" ? endDate : "",
      nightlyPrice: Number(nightlyPrice),
      label,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TagIcon
              strokeWidth={1.5}
              className="size-4 text-accent-terracotta"
              aria-hidden="true"
            />
            <span>
              {editingExisting
                ? "Ubah Tarif Tanggal Khusus"
                : "Atur Tarif Tanggal Khusus (Peak Season)"}
            </span>
          </DialogTitle>
          <DialogDescription>
            Tarif khusus menimpa tarif reguler hari biasa maupun akhir pekan
            pada tanggal yang dipilih. Pemesanan yang sudah ada tetap memakai
            snapshot harga lamanya.
          </DialogDescription>
        </DialogHeader>

        <form
          id="upsert-special-rate-form"
          onSubmit={handleSubmit}
          noValidate
          data-testid="special-rate-form"
          className="flex flex-col gap-4"
        >
          {errorMessage ? (
            <Alert variant="destructive" data-testid="special-rate-error-alert">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Menyimpan Tarif Khusus</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-secondary/40 px-3.5 py-2 text-xs text-muted-foreground tabular-nums">
            <span>
              Tarif Hari Biasa:{" "}
              <strong className="text-foreground">
                {formatRupiah(weekdayPrice)}
              </strong>
            </span>
            <span>
              Tarif Akhir Pekan:{" "}
              <strong className="text-foreground">
                {formatRupiah(weekendPrice)}
              </strong>
            </span>
          </div>

          {!editingExisting ? (
            <Tabs
              value={mode}
              onValueChange={(value) => {
                if (value === "single" || value === "range") {
                  setMode(value);
                  if (value === "range" && (!endDate || endDate < startDate)) {
                    setEndDate(startDate);
                  }
                }
              }}
            >
              <TabsList className="w-full">
                <TabsTrigger value="single">Tanggal Tunggal</TabsTrigger>
                <TabsTrigger value="range">Rentang Tanggal</TabsTrigger>
              </TabsList>
            </Tabs>
          ) : null}

          <FieldGroup className="gap-4">
            {rooms.length > 0 ? (
              <Field>
                <FieldLabel htmlFor="special-rate-room-scope">
                  Berlaku Untuk
                </FieldLabel>
                <Select
                  value={roomId}
                  onValueChange={(value) => {
                    if (value) setRoomId(value);
                  }}
                  disabled={isSubmitting || editingExisting}
                >
                  <SelectTrigger
                    id="special-rate-room-scope"
                    className="w-full"
                  >
                    <SelectValue>
                      {roomId === ALL_ROOMS_VALUE
                        ? "Semua Tipe Kamar (Global)"
                        : (rooms.find((r) => r.id === roomId)?.name ??
                          "Semua Tipe Kamar (Global)")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={ALL_ROOMS_VALUE}>
                        Semua Tipe Kamar (Global)
                      </SelectItem>
                      {rooms.map((room) => (
                        <SelectItem key={room.id} value={room.id}>
                          {room.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            ) : null}

            <div
              className={
                mode === "range"
                  ? "grid grid-cols-1 gap-4 sm:grid-cols-2"
                  : "grid grid-cols-1 gap-4"
              }
            >
              <Field data-invalid={Boolean(fieldErrors.startDate) || undefined}>
                <FieldLabel htmlFor="special-rate-start-date">
                  {mode === "range" ? "Dari Tanggal" : "Tanggal Khusus"}
                </FieldLabel>
                <Input
                  id="special-rate-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (mode === "range" && (!endDate || endDate < nextStart)) {
                      setEndDate(nextStart);
                    }
                  }}
                  disabled={isSubmitting || editingExisting}
                  aria-invalid={Boolean(fieldErrors.startDate) || undefined}
                  className="tabular-nums"
                />
                {fieldErrors.startDate?.[0] ? (
                  <FieldError>{fieldErrors.startDate[0]}</FieldError>
                ) : null}
              </Field>

              {mode === "range" ? (
                <Field data-invalid={Boolean(fieldErrors.endDate) || undefined}>
                  <FieldLabel htmlFor="special-rate-end-date">
                    Sampai Tanggal (Inklusif)
                  </FieldLabel>
                  <Input
                    id="special-rate-end-date"
                    type="date"
                    min={startDate || undefined}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.endDate) || undefined}
                    className="tabular-nums"
                  />
                  <FieldDescription>
                    Maksimal {MAX_SPECIAL_RATE_RANGE_DAYS} hari dalam satu kali
                    simpan.
                  </FieldDescription>
                  {fieldErrors.endDate?.[0] ? (
                    <FieldError>{fieldErrors.endDate[0]}</FieldError>
                  ) : null}
                </Field>
              ) : null}
            </div>

            <Field
              data-invalid={Boolean(fieldErrors.nightlyPrice) || undefined}
            >
              <FieldLabel htmlFor="special-rate-price">
                Tarif Per Malam (Rp)
              </FieldLabel>
              <Input
                id="special-rate-price"
                type="number"
                min={0}
                step={50000}
                inputMode="numeric"
                value={nightlyPrice}
                onChange={(e) => setNightlyPrice(e.target.value)}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.nightlyPrice) || undefined}
                className="tabular-nums"
              />
              <FieldDescription className="tabular-nums">
                {hasValidPrice
                  ? `Pratinjau tarif: ${formatRupiah(parsedPrice)} / malam`
                  : "Masukkan nominal Rupiah bulat tanpa titik atau koma."}
              </FieldDescription>
              {fieldErrors.nightlyPrice?.[0] ? (
                <FieldError>{fieldErrors.nightlyPrice[0]}</FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.label) || undefined}>
              <FieldLabel htmlFor="special-rate-label">
                Label / Keterangan
              </FieldLabel>
              <Input
                id="special-rate-label"
                type="text"
                placeholder="Contoh: Peak Season Lebaran, Libur Natal, Malam Tahun Baru"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.label) || undefined}
              />
              <FieldDescription>
                Ditampilkan pada rincian harga pelanggan saat memilih tanggal
                ini.
              </FieldDescription>
              {fieldErrors.label?.[0] ? (
                <FieldError>{fieldErrors.label[0]}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>

          {targetDaysCount > 0 &&
          targetDaysCount <= MAX_SPECIAL_RATE_RANGE_DAYS &&
          hasValidPrice ? (
            <div className="rounded-md border border-accent-terracotta/30 bg-accent-terracotta/10 px-3.5 py-2.5 text-xs text-foreground tabular-nums">
              Menerapkan tarif{" "}
              <strong>{formatRupiah(parsedPrice)}/malam</strong> untuk{" "}
              <strong>{targetDaysCount} tanggal</strong> (
              {mode === "range" && endDate !== startDate
                ? `${formatDateId(startDate, { shortMonth: true })} – ${formatDateId(endDate, { shortMonth: true })}`
                : formatDateId(startDate, { shortMonth: true })}
              ).
            </div>
          ) : null}
        </form>

        <DialogFooter showCloseButton>
          <Button
            type="submit"
            form="upsert-special-rate-form"
            disabled={
              isSubmitting ||
              targetDaysCount < 1 ||
              targetDaysCount > MAX_SPECIAL_RATE_RANGE_DAYS ||
              !hasValidPrice
            }
            data-testid="special-rate-submit-button"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Menyimpan...
              </>
            ) : editingExisting ? (
              "Simpan Perubahan Tarif"
            ) : (
              "Simpan Tarif Khusus"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
