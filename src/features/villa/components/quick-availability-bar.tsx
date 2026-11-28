"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, CalendarIcon, UsersIcon } from "lucide-react";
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
import { addDaysIso } from "@/features/availability/calendar-utils";
import { buildQuickAvailabilityHref } from "@/features/villa/villa-utils";
import { formatRupiah, getTodayJakartaIso } from "@/lib/format";

interface QuickAvailabilityBarProps {
  maxGuests: number;
  startingPrice: number;
}

const subscribeNoop = () => () => {};

export function QuickAvailabilityBar({
  maxGuests,
  startingPrice,
}: QuickAvailabilityBarProps) {
  const router = useRouter();
  const safeMaxGuests = Math.max(1, maxGuests);
  const defaultGuests = Math.min(2, safeMaxGuests);

  const todayIso = useSyncExternalStore(
    subscribeNoop,
    () => getTodayJakartaIso(),
    () => ""
  );

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(String(defaultGuests));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const minCheckOut = checkIn
    ? addDaysIso(checkIn, 1)
    : todayIso
      ? addDaysIso(todayIso, 1)
      : undefined;

  const guestOptions = Array.from({ length: safeMaxGuests }, (_, idx) =>
    String(idx + 1)
  );

  function handleCheckInChange(nextCheckIn: string) {
    setCheckIn(nextCheckIn);
    setErrorMessage(null);

    if (nextCheckIn && (!checkOut || checkOut <= nextCheckIn)) {
      try {
        setCheckOut(addDaysIso(nextCheckIn, 1));
      } catch {
        // Biarkan validasi saat submit jika input tanggal belum lengkap
      }
    }
  }

  function handleCheckOutChange(nextCheckOut: string) {
    setCheckOut(nextCheckOut);
    setErrorMessage(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedGuests = Number.parseInt(guests, 10);
    const result = buildQuickAvailabilityHref({
      checkIn,
      checkOut,
      guests: Number.isNaN(parsedGuests) ? undefined : parsedGuests,
    });

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    if (todayIso && checkIn && checkIn < todayIso) {
      setErrorMessage("Tanggal check-in tidak boleh sebelum hari ini.");
      return;
    }

    setErrorMessage(null);
    router.push(result.href);
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label="Cek cepat ketersediaan tanggal"
      data-testid="quick-availability-bar"
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 sm:p-5"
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
        <Field data-invalid={Boolean(errorMessage) || undefined}>
          <FieldLabel htmlFor="quick-check-in" className="text-xs text-muted-foreground">
            <CalendarIcon aria-hidden={true} strokeWidth={1.5} className="size-3.5" />
            Check-in
          </FieldLabel>
          <Input
            id="quick-check-in"
            name="checkIn"
            type="date"
            value={checkIn}
            min={todayIso || undefined}
            onChange={(event) => handleCheckInChange(event.target.value)}
            aria-invalid={Boolean(errorMessage) || undefined}
            className="h-10 tabular-nums"
          />
        </Field>

        <Field data-invalid={Boolean(errorMessage) || undefined}>
          <FieldLabel htmlFor="quick-check-out" className="text-xs text-muted-foreground">
            <CalendarIcon aria-hidden={true} strokeWidth={1.5} className="size-3.5" />
            Check-out
          </FieldLabel>
          <Input
            id="quick-check-out"
            name="checkOut"
            type="date"
            value={checkOut}
            min={minCheckOut}
            onChange={(event) => handleCheckOutChange(event.target.value)}
            aria-invalid={Boolean(errorMessage) || undefined}
            className="h-10 tabular-nums"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="quick-guests" className="text-xs text-muted-foreground">
            <UsersIcon aria-hidden={true} strokeWidth={1.5} className="size-3.5" />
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
          className="h-10 w-full sm:col-span-2 lg:col-span-1 lg:w-auto lg:px-6"
        >
          Cek Harga
          <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
        </Button>
      </FieldGroup>

      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
    </form>
  );
}
