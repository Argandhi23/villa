"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, BedDoubleIcon, CalendarIcon, UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildQuickAvailabilityHref,
  getTodayIsoInTimeZone,
  safeAddDaysIso,
  type QuickAvailabilityInvalidField,
} from "@/features/villa/villa-utils";
import type { PublicVillaRoom } from "@/features/villa/types";
import { formatRupiah } from "@/lib/format";

const AVAILABILITY_WINDOW_DAYS = 365;
const FALLBACK_MAX_ISO_DATE = "9999-12-31";
const ERROR_ELEMENT_ID = "quick-availability-error";

interface QuickAvailabilityBarProps {
  maxGuests: number;
  startingPrice: number;
  maxNightsOnline?: number;
  timezone?: string;
  rooms?: PublicVillaRoom[];
}

const subscribeNoop = () => () => {};

export function QuickAvailabilityBar({
  maxGuests,
  startingPrice,
  maxNightsOnline,
  timezone,
  rooms = [],
}: QuickAvailabilityBarProps) {
  const router = useRouter();
  const [selectedRoomSlug, setSelectedRoomSlug] = useState(
    rooms[0]?.slug ?? ""
  );
  const activeRoom = rooms.find((room) => room.slug === selectedRoomSlug);
  const safeMaxGuests = Math.max(1, activeRoom?.max_guests ?? maxGuests);
  const defaultGuests = Math.min(2, safeMaxGuests);

  const todayIso = useSyncExternalStore(
    subscribeNoop,
    () => getTodayIsoInTimeZone(timezone),
    () => ""
  );

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(String(defaultGuests));
  const [errorState, setErrorState] = useState<{
    message: string;
    invalidField: QuickAvailabilityInvalidField;
  } | null>(null);

  const maxCheckIn =
    safeAddDaysIso(todayIso, AVAILABILITY_WINDOW_DAYS) ?? FALLBACK_MAX_ISO_DATE;
  const maxCheckOut =
    safeAddDaysIso(todayIso, AVAILABILITY_WINDOW_DAYS + 1) ??
    FALLBACK_MAX_ISO_DATE;

  const minCheckOut =
    safeAddDaysIso(checkIn, 1) ?? safeAddDaysIso(todayIso, 1) ?? undefined;

  const guestOptions = Array.from({ length: safeMaxGuests }, (_, idx) =>
    String(idx + 1)
  );

  function handleCheckInChange(nextCheckIn: string) {
    setCheckIn(nextCheckIn);
    setErrorState(null);

    if (nextCheckIn && (!checkOut || checkOut <= nextCheckIn)) {
      const nextDay = safeAddDaysIso(nextCheckIn, 1);
      if (nextDay) {
        setCheckOut(nextDay);
      }
    }
  }

  function handleCheckOutChange(nextCheckOut: string) {
    setCheckOut(nextCheckOut);
    setErrorState(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedGuests = Number.parseInt(guests, 10);
    const result = buildQuickAvailabilityHref({
      kamar: selectedRoomSlug || undefined,
      checkIn,
      checkOut,
      guests: Number.isNaN(parsedGuests) ? undefined : parsedGuests,
      todayIso: todayIso || undefined,
      maxCheckInIso: todayIso ? maxCheckIn : undefined,
      maxNightsOnline,
    });

    if (!result.ok) {
      setErrorState({
        message: result.error,
        invalidField: result.invalidField,
      });
      return;
    }

    setErrorState(null);
    router.push(result.href);
  }

  const isCheckInInvalid =
    errorState?.invalidField === "checkIn" ||
    errorState?.invalidField === "both";
  const isCheckOutInvalid =
    errorState?.invalidField === "checkOut" ||
    errorState?.invalidField === "both";

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label="Cek cepat ketersediaan tanggal"
      data-testid="quick-availability-bar"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <p className="text-sm font-medium text-foreground">
          Cek ketersediaan &amp; hitung tarif per malam
        </p>
        <p className="text-sm text-muted-foreground tabular-nums">
          Mulai dari{" "}
          <span className="font-semibold text-foreground">
            {formatRupiah(startingPrice)}
          </span>{" "}
          / malam
        </p>
      </div>

      <FieldGroup className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_10rem_auto] lg:items-end">
        {rooms.length > 0 ? (
          <Field className="sm:col-span-2 lg:col-span-4">
            <FieldLabel
              htmlFor="quick-room"
              className="text-xs text-muted-foreground"
            >
              <BedDoubleIcon
                aria-hidden={true}
                strokeWidth={1.5}
                className="size-3.5"
              />
              Pilih Tipe Kamar
            </FieldLabel>
            <Select
              value={selectedRoomSlug}
              onValueChange={(nextValue) => {
                if (nextValue) {
                  setSelectedRoomSlug(nextValue);
                  const nextRoom = rooms.find((r) => r.slug === nextValue);
                  if (nextRoom && Number.parseInt(guests, 10) > nextRoom.max_guests) {
                    setGuests(String(nextRoom.max_guests));
                  }
                }
              }}
            >
              <SelectTrigger
                id="quick-room"
                aria-label="Pilih tipe kamar"
                className="h-10 w-full tabular-nums"
              >
                <SelectValue>
                  {(value: string | null) => {
                    const matched = rooms.find((r) => r.slug === value);
                    return matched
                      ? `${matched.name} — ${formatRupiah(matched.weekday_price)}/malam`
                      : "Pilih tipe kamar";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  {rooms.map((room) => (
                    <SelectItem
                      key={room.id}
                      value={room.slug}
                      className="tabular-nums"
                    >
                      {room.name} — {formatRupiah(room.weekday_price)}/malam
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        ) : null}

        <Field data-invalid={isCheckInInvalid || undefined}>
          <FieldLabel
            htmlFor="quick-check-in"
            className="text-xs text-muted-foreground"
          >
            <CalendarIcon
              aria-hidden={true}
              strokeWidth={1.5}
              className="size-3.5"
            />
            Check-in
          </FieldLabel>
          <Input
            id="quick-check-in"
            name="checkIn"
            type="date"
            value={checkIn}
            min={todayIso || undefined}
            max={maxCheckIn}
            onChange={(event) => handleCheckInChange(event.target.value)}
            aria-invalid={isCheckInInvalid || undefined}
            aria-describedby={isCheckInInvalid ? ERROR_ELEMENT_ID : undefined}
            className="h-10 tabular-nums"
          />
        </Field>

        <Field data-invalid={isCheckOutInvalid || undefined}>
          <FieldLabel
            htmlFor="quick-check-out"
            className="text-xs text-muted-foreground"
          >
            <CalendarIcon
              aria-hidden={true}
              strokeWidth={1.5}
              className="size-3.5"
            />
            Check-out
          </FieldLabel>
          <Input
            id="quick-check-out"
            name="checkOut"
            type="date"
            value={checkOut}
            min={minCheckOut}
            max={maxCheckOut}
            onChange={(event) => handleCheckOutChange(event.target.value)}
            aria-invalid={isCheckOutInvalid || undefined}
            aria-describedby={isCheckOutInvalid ? ERROR_ELEMENT_ID : undefined}
            className="h-10 tabular-nums"
          />
        </Field>

        <Field>
          <FieldLabel
            htmlFor="quick-guests"
            className="text-xs text-muted-foreground"
          >
            <UsersIcon
              aria-hidden={true}
              strokeWidth={1.5}
              className="size-3.5"
            />
            Jumlah Tamu
          </FieldLabel>
          <Select
            value={guests}
            onValueChange={(nextValue) => {
              if (nextValue) {
                setGuests(nextValue);
              }
            }}
          >
            <SelectTrigger
              id="quick-guests"
              aria-label="Pilih jumlah tamu"
              className="h-10 w-full tabular-nums"
            >
              <SelectValue>
                {(value: string | null) =>
                  value ? `${value} Tamu` : "Pilih tamu"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="start">
              <SelectGroup>
                {guestOptions.map((option) => (
                  <SelectItem
                    key={option}
                    value={option}
                    className="tabular-nums"
                  >
                    {option} Tamu
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Button
          type="submit"
          size="lg"
          className="h-10 w-full rounded-full sm:col-span-2 lg:col-span-1 lg:w-auto lg:px-6"
        >
          Cek Harga
          <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
        </Button>
      </FieldGroup>

      {errorState ? (
        <FieldError id={ERROR_ELEMENT_ID}>{errorState.message}</FieldError>
      ) : null}
    </form>
  );
}
