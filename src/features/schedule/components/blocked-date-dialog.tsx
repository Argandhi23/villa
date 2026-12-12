"use client";

import { useMemo, useState } from "react";
import { AlertCircleIcon, BanIcon } from "lucide-react";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  addDaysIso,
  diffDaysIso,
} from "@/features/availability/calendar-utils";
import { createBlockedDateAction } from "@/features/schedule/actions";
import { getBlockedInclusiveLastNight } from "@/features/schedule/calendar-helpers";
import type { PublicVillaRoom } from "@/features/villa/types";
import { formatDateId, parseIsoDateStrict } from "@/lib/format";

const ALL_ROOMS_VALUE = "all";

interface BlockedDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialStartDate: string;
  initialEndDate?: string;
  rooms?: PublicVillaRoom[];
  initialRoomId?: string | null;
  initialRoomUnitId?: string | null;
}

export function BlockedDateDialog({
  open,
  onOpenChange,
  initialStartDate,
  initialEndDate,
  rooms = [],
  initialRoomId = null,
  initialRoomUnitId = null,
}: BlockedDateDialogProps) {
  const safeEnd =
    initialEndDate && initialEndDate > initialStartDate
      ? initialEndDate
      : addDaysIso(initialStartDate, 1);

  const [roomId, setRoomId] = useState<string>(initialRoomId ?? ALL_ROOMS_VALUE);
  const [roomUnitId, setRoomUnitId] = useState<string>(
    initialRoomUnitId ?? ALL_ROOMS_VALUE
  );
  const selectedRoomObj = useMemo(
    () =>
      roomId === ALL_ROOMS_VALUE
        ? null
        : (rooms.find((r) => r.id === roomId) ?? null),
    [roomId, rooms]
  );
  const availableUnits = useMemo(
    () => selectedRoomObj?.units ?? [],
    [selectedRoomObj]
  );
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(safeEnd);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const rangeSummary = useMemo(() => {
    if (!parseIsoDateStrict(startDate) || !parseIsoDateStrict(endDate)) {
      return null;
    }
    const nights = diffDaysIso(startDate, endDate);
    if (nights < 1) {
      return null;
    }
    const lastNight = getBlockedInclusiveLastNight(startDate, endDate);
    return {
      nights,
      lastNight,
    };
  }, [startDate, endDate]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setIsSubmitting(true);

    const result = await createBlockedDateAction({
      roomId: roomId === ALL_ROOMS_VALUE ? "" : roomId,
      roomUnitId:
        roomId === ALL_ROOMS_VALUE || roomUnitId === ALL_ROOMS_VALUE
          ? ""
          : roomUnitId,
      startDate,
      endDate,
      reason,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    setReason("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BanIcon
              strokeWidth={1.5}
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>Blokir Tanggal Villa</span>
          </DialogTitle>
          <DialogDescription>
            Tutup ketersediaan villa untuk perawatan, renovasi, atau pemakaian
            pemilik. Sistem otomatis menolak jika bertabrakan dengan pemesanan
            aktif.
          </DialogDescription>
        </DialogHeader>

        <form
          id="create-blocked-date-form"
          onSubmit={handleSubmit}
          noValidate
          data-testid="blocked-date-form"
          className="flex flex-col gap-4"
        >
          {errorMessage ? (
            <Alert variant="destructive" data-testid="blocked-date-error-alert">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Tidak Dapat Memblokir Tanggal</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup className="gap-4">
            {rooms.length > 0 ? (
              <Field>
                <FieldLabel htmlFor="block-room-scope">
                  Berlaku Untuk
                </FieldLabel>
                <Select
                  value={roomId}
                  onValueChange={(value) => {
                    if (value) {
                      setRoomId(value);
                      setRoomUnitId(ALL_ROOMS_VALUE);
                    }
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger id="block-room-scope" className="w-full">
                    <SelectValue>
                      {roomId === ALL_ROOMS_VALUE
                        ? "Semua Tipe Kamar (Seluruh 17 Unit)"
                        : (rooms.find((r) => r.id === roomId)?.name ??
                          "Semua Tipe Kamar")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={ALL_ROOMS_VALUE}>
                        Semua Tipe Kamar (Seluruh 17 Unit)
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

            {selectedRoomObj && availableUnits.length > 0 ? (
              <Field>
                <FieldLabel htmlFor="block-room-unit-scope">
                  Nomor Kamar Fisik (Opsional)
                </FieldLabel>
                <Select
                  value={roomUnitId}
                  onValueChange={(value) => {
                    if (value) setRoomUnitId(value);
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger id="block-room-unit-scope" className="w-full">
                    <SelectValue>
                      {roomUnitId === ALL_ROOMS_VALUE
                        ? `Semua Unit di Tipe Ini (${availableUnits.length} unit)`
                        : (availableUnits.find((u) => u.id === roomUnitId)
                            ?.unit_label ?? "Semua Unit")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={ALL_ROOMS_VALUE}>
                        Semua Unit di Tipe Ini ({availableUnits.length} unit)
                      </SelectItem>
                      {availableUnits.map((unit) => (
                        <SelectItem key={unit.id} value={unit.id}>
                          {unit.unit_label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(fieldErrors.startDate) || undefined}>
                <FieldLabel htmlFor="block-start-date">
                  Tanggal Mulai Blokir
                </FieldLabel>
                <Input
                  id="block-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (
                      nextStart &&
                      parseIsoDateStrict(nextStart) &&
                      (!endDate || endDate <= nextStart)
                    ) {
                      setEndDate(addDaysIso(nextStart, 1));
                    }
                  }}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.startDate) || undefined}
                  className="tabular-nums"
                />
                {fieldErrors.startDate?.[0] ? (
                  <FieldError>{fieldErrors.startDate[0]}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(fieldErrors.endDate) || undefined}>
                <FieldLabel htmlFor="block-end-date">
                  Tanggal Buka Kembali
                </FieldLabel>
                <Input
                  id="block-end-date"
                  type="date"
                  min={
                    parseIsoDateStrict(startDate)
                      ? addDaysIso(startDate, 1)
                      : undefined
                  }
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.endDate) || undefined}
                  className="tabular-nums"
                />
                <FieldDescription>
                  Tanggal villa kembali bisa dipesan untuk check-in (interval
                  setengah-terbuka).
                </FieldDescription>
                {fieldErrors.endDate?.[0] ? (
                  <FieldError>{fieldErrors.endDate[0]}</FieldError>
                ) : null}
              </Field>
            </div>

            {rangeSummary ? (
              <div className="rounded-md border border-border bg-secondary/50 px-3.5 py-2.5 text-xs text-muted-foreground tabular-nums">
                <span className="font-medium text-foreground">
                  {rangeSummary.nights} malam diblokir:
                </span>{" "}
                {rangeSummary.nights === 1
                  ? formatDateId(startDate, { shortMonth: true })
                  : `${formatDateId(startDate, { shortMonth: true })} – ${formatDateId(rangeSummary.lastNight, { shortMonth: true })}`}
                . Villa terbuka kembali untuk check-in pada{" "}
                <span className="font-medium text-foreground">
                  {formatDateId(endDate, { shortMonth: true })}
                </span>
                .
              </div>
            ) : null}

            <Field data-invalid={Boolean(fieldErrors.reason) || undefined}>
              <FieldLabel htmlFor="block-reason">Alasan Blokir</FieldLabel>
              <Textarea
                id="block-reason"
                rows={3}
                placeholder="Contoh: Perawatan berkala kamar, perbaikan AC, atau pemakaian keluarga pemilik"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.reason) || undefined}
              />
              <FieldDescription>
                Hanya terlihat oleh pengelola. Tamu hanya melihat status tanggal
                tidak tersedia.
              </FieldDescription>
              {fieldErrors.reason?.[0] ? (
                <FieldError>{fieldErrors.reason[0]}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter showCloseButton>
          <Button
            type="submit"
            form="create-blocked-date-form"
            disabled={isSubmitting || !rangeSummary}
            data-testid="blocked-date-submit-button"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Menyimpan...
              </>
            ) : (
              "Simpan Blokir Tanggal"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
