"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { cn } from "cn";
import {
  BedDoubleIcon,
  CameraIcon,
  CheckIcon,
  InfoIcon,
  UsersIcon,
} from "lucide-react";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import {
  calculateBookingPricing,
  resolveRoomSpecialRates,
} from "@/lib/pricing";
import { refreshPublicAvailabilityAction } from "@/features/availability/actions";
import { isStayRangeAvailable } from "@/features/availability/calendar-utils";
import { AvailabilityCalendar } from "@/features/availability/components/availability-calendar";
import type {
  PublicAvailabilityData,
  PublicVillaBookingSettings,
  UnavailableDateEntry,
  VillaCoverPhoto,
} from "@/features/availability/types";
import { createGuestBookingAction } from "@/features/booking/actions";
import { BookingConfirmationView } from "@/features/booking/components/booking-confirmation-view";
import { BookingPricingSummary } from "@/features/booking/components/booking-pricing-summary";
import {
  GuestBookingForm,
  type GuestFormValues,
} from "@/features/booking/components/guest-booking-form";
import { guestBookingSchema } from "@/features/booking/schemas";
import type { GuestBookingReceipt } from "@/features/booking/types";
import type {
  PublicVillaGalleryItem,
  PublicVillaRoom,
} from "@/features/villa/types";
import { getRoomPhotos } from "@/features/villa/villa-utils";
import type { ActionErrorCode } from "@/types/action";

const BOOKING_FORM_ID = "guest-booking-form";

interface BookingFlowClientProps {
  initialAvailability: PublicAvailabilityData;
  initialUnavailableByRoomId: Record<string, UnavailableDateEntry[]>;
  rooms: PublicVillaRoom[];
  gallery: PublicVillaGalleryItem[];
  initialRoomId: string | null;
  settings: PublicVillaBookingSettings;
  coverPhoto: VillaCoverPhoto | null;
  siteUrl: string;
  initialCheckIn: string | null;
  initialCheckOut: string | null;
  initialGuests: number;
  prefillNotice: string | null;
}

export function BookingFlowClient({
  initialAvailability,
  initialUnavailableByRoomId,
  rooms,
  gallery,
  initialRoomId,
  settings,
  coverPhoto,
  siteUrl,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  prefillNotice: initialPrefillNotice,
}: BookingFlowClientProps) {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(
    initialRoomId ?? rooms[0]?.id ?? null
  );
  const [availabilityMeta, setAvailabilityMeta] = useState({
    todayIso: initialAvailability.todayIso,
    rangeFrom: initialAvailability.rangeFrom,
    rangeTo: initialAvailability.rangeTo,
    specialRates: initialAvailability.specialRates,
  });
  const [unavailableByRoomId, setUnavailableByRoomId] = useState<
    Record<string, UnavailableDateEntry[]>
  >(initialUnavailableByRoomId);
  const [isRefreshingAvailability, setIsRefreshingAvailability] =
    useState(false);

  const [checkIn, setCheckIn] = useState<string | null>(initialCheckIn);
  const [checkOut, setCheckOut] = useState<string | null>(initialCheckOut);
  const [prefillNotice, setPrefillNotice] = useState<string | null>(
    initialPrefillNotice
  );

  const [formValues, setFormValues] = useState<GuestFormValues>({
    fullName: "",
    whatsapp: "",
    email: "",
    guestCount: initialGuests,
    specialRequests: "",
    agreePolicy: false,
    website: "",
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [serverError, setServerError] = useState<{
    code: ActionErrorCode;
    message: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<GuestBookingReceipt | null>(null);

  const calendarSectionRef = useRef<HTMLDivElement | null>(null);
  const formSectionRef = useRef<HTMLDivElement | null>(null);

  const selectedRoom = useMemo(
    () =>
      rooms.find((room) => room.id === selectedRoomId) ?? rooms[0] ?? null,
    [rooms, selectedRoomId]
  );

  const activeUnavailableDates = useMemo(() => {
    if (!selectedRoom) {
      return initialAvailability.unavailableDates;
    }
    return unavailableByRoomId[selectedRoom.id] ?? [];
  }, [initialAvailability.unavailableDates, selectedRoom, unavailableByRoomId]);

  const activeSpecialRates = useMemo(
    () =>
      resolveRoomSpecialRates(
        availabilityMeta.specialRates,
        selectedRoom?.id ?? null
      ),
    [availabilityMeta.specialRates, selectedRoom]
  );

  const activeRoomCoverPhoto = useMemo<VillaCoverPhoto | null>(() => {
    if (selectedRoom) {
      const photos = getRoomPhotos(gallery, selectedRoom.id);
      if (photos[0]) {
        return {
          storage_path: photos[0].storage_path,
          public_url: photos[0].public_url,
          alt_text: photos[0].alt_text,
        };
      }
    }
    return coverPhoto;
  }, [coverPhoto, gallery, selectedRoom]);

  const activeWeekdayPrice =
    selectedRoom?.weekday_price ?? settings.weekday_price;
  const activeWeekendPrice =
    selectedRoom?.weekend_price ?? settings.weekend_price;
  const activeMaxGuests = selectedRoom?.max_guests ?? settings.max_guests;

  function focusFirstInvalidField(errors: Record<string, string[]>) {
    if (errors.checkIn || errors.checkOut) {
      calendarSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }

    const fieldSelectorOrder: Array<[string, string]> = [
      ["fullName", "#booking-full-name"],
      ["whatsapp", "#booking-whatsapp"],
      ["email", "#booking-email"],
      ["guestCount", "#booking-guest-count"],
      ["specialRequests", "#booking-special-requests"],
      ["agreePolicy", '[data-testid="booking-agree-policy-control"]'],
    ];

    for (const [key, selector] of fieldSelectorOrder) {
      if (errors[key]?.length) {
        const el = document.querySelector<HTMLElement>(selector);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus({ preventScroll: true });
          return;
        }
      }
    }

    formSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const pricing = useMemo(() => {
    if (!checkIn || !checkOut) {
      return null;
    }

    try {
      return calculateBookingPricing({
        checkIn,
        checkOut,
        weekdayPrice: activeWeekdayPrice,
        weekendPrice: activeWeekendPrice,
        weekendNights: settings.weekend_nights,
        specialRates: activeSpecialRates,
        dpPercentage: settings.dp_percentage,
        maxNights: settings.max_nights_online,
      });
    } catch {
      return null;
    }
  }, [
    activeSpecialRates,
    activeWeekdayPrice,
    activeWeekendPrice,
    checkIn,
    checkOut,
    settings.dp_percentage,
    settings.max_nights_online,
    settings.weekend_nights,
  ]);

  function handleSelectRoom(nextRoom: PublicVillaRoom) {
    if (nextRoom.id === selectedRoom?.id) {
      return;
    }

    setSelectedRoomId(nextRoom.id);
    setServerError((prev) => (prev?.code === "DATE_CONFLICT" ? null : prev));

    // Clamp jumlah tamu jika melebihi kapasitas kamar baru
    if (formValues.guestCount > nextRoom.max_guests) {
      setFormValues((prev) => ({
        ...prev,
        guestCount: nextRoom.max_guests,
      }));
    }

    // Periksa apakah tanggal yang sedang dipilih tersedia pada kamar baru
    const nextRoomUnavailable = unavailableByRoomId[nextRoom.id] ?? [];
    const nextUnavailableSet = new Set(nextRoomUnavailable.map((u) => u.date));
    if (checkIn && checkOut) {
      const check = isStayRangeAvailable({
        checkIn,
        checkOut,
        todayIso: availabilityMeta.todayIso,
        rangeTo: availabilityMeta.rangeTo,
        maxNightsOnline: settings.max_nights_online,
        unavailableSet: nextUnavailableSet,
      });
      if (!check.ok) {
        setCheckIn(null);
        setCheckOut(null);
        setPrefillNotice(
          `Tanggal yang sebelumnya dipilih tidak tersedia untuk ${nextRoom.name}. Silakan pilih tanggal lain pada kalender.`
        );
      } else {
        setPrefillNotice(null);
      }
    } else if (checkIn && !checkOut && nextUnavailableSet.has(checkIn)) {
      setCheckIn(null);
      setPrefillNotice(
        `Tanggal check-in yang sebelumnya dipilih sudah terisi untuk ${nextRoom.name}. Silakan pilih tanggal lain.`
      );
    } else {
      setPrefillNotice(null);
    }

    // Sinkronkan URL ?kamar=<slug> tanpa round-trip server
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("kamar", nextRoom.slug);
      window.history.replaceState(null, "", url.toString());
    } catch {
      // Abaikan bila history API tidak tersedia
    }
  }

  async function refreshAvailability(targetRoomId?: string | null) {
    const roomToRefresh = targetRoomId ?? selectedRoom?.id ?? undefined;
    setIsRefreshingAvailability(true);
    try {
      const result = await refreshPublicAvailabilityAction(roomToRefresh);
      if (result.ok) {
        setAvailabilityMeta({
          todayIso: result.data.todayIso,
          rangeFrom: result.data.rangeFrom,
          rangeTo: result.data.rangeTo,
          specialRates: result.data.specialRates,
        });
        if (roomToRefresh) {
          setUnavailableByRoomId((prev) => ({
            ...prev,
            [roomToRefresh]: result.data.unavailableDates,
          }));
        }
      }
    } finally {
      setIsRefreshingAvailability(false);
    }
  }

  function handleRangeChange(next: {
    checkIn: string | null;
    checkOut: string | null;
  }) {
    setCheckIn(next.checkIn);
    setCheckOut(next.checkOut);
    setPrefillNotice(null);
    setServerError((prev) => (prev?.code === "DATE_CONFLICT" ? null : prev));
    setFieldErrors((prev) => {
      if (!prev.checkIn && !prev.checkOut) {
        return prev;
      }
      const nextErrors = { ...prev };
      delete nextErrors.checkIn;
      delete nextErrors.checkOut;
      return nextErrors;
    });
  }

  function handleChangeField<K extends keyof GuestFormValues>(
    key: K,
    value: GuestFormValues[K]
  ) {
    setFormValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setServerError(null);

    if (!checkIn || !checkOut || !pricing) {
      setFieldErrors((prev) => ({
        ...prev,
        checkOut: [
          "Silakan pilih tanggal check-in dan check-out yang valid pada kalender terlebih dahulu.",
        ],
      }));
      calendarSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      return;
    }

    const payload = {
      roomId: selectedRoom?.id,
      checkIn,
      checkOut,
      fullName: formValues.fullName,
      whatsapp: formValues.whatsapp,
      email: formValues.email,
      guestCount: formValues.guestCount,
      specialRequests: formValues.specialRequests,
      agreePolicy: formValues.agreePolicy,
      website: formValues.website,
    };

    const clientCheck = guestBookingSchema.safeParse(payload);
    if (!clientCheck.success) {
      const flattened = z.flattenError(clientCheck.error);
      const nextFieldErrors: Record<string, string[]> = {};
      for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
        if (Array.isArray(messages) && messages.length > 0) {
          nextFieldErrors[key] = messages;
        }
      }
      setFieldErrors(nextFieldErrors);
      focusFirstInvalidField(nextFieldErrors);
      return;
    }

    if (formValues.guestCount > activeMaxGuests) {
      const nextFieldErrors = {
        guestCount: [
          `Jumlah tamu maksimal ${activeMaxGuests} orang untuk ${selectedRoom?.name ?? settings.name}.`,
        ],
      };
      setFieldErrors(nextFieldErrors);
      focusFirstInvalidField(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const result = await createGuestBookingAction(payload);

      if (!result.ok) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        setServerError({
          code: result.code,
          message: result.message,
        });

        if (result.code === "DATE_CONFLICT") {
          setCheckIn(null);
          setCheckOut(null);
          await refreshAvailability(selectedRoom?.id);
          calendarSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        } else if (
          result.fieldErrors &&
          Object.keys(result.fieldErrors).length > 0
        ) {
          focusFirstInvalidField(result.fieldErrors);
        } else {
          formSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
        return;
      }

      setReceipt(result.data);
      setCheckIn(null);
      setCheckOut(null);
      void refreshAvailability(result.data.room_id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleBackToCalendar() {
    await refreshAvailability(selectedRoom?.id);
    setReceipt(null);
    setServerError(null);
    setFieldErrors({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (receipt) {
    return (
      <BookingConfirmationView
        receipt={receipt}
        settings={settings}
        siteUrl={siteUrl}
        onBackToCalendar={handleBackToCalendar}
      />
    );
  }

  const dateError = fieldErrors.checkOut?.[0] ?? fieldErrors.checkIn?.[0];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Langkah 1 & 2 (Kiri 7/12): Pemilih Tipe Kamar + Kalender Ketersediaan */}
      <div className="flex flex-col gap-6 lg:col-span-7 lg:col-start-1">
        {rooms.length > 0 ? (
          <Card className="rounded-2xl">
            <CardHeader className="border-b border-border">
              <CardTitle as="h2" className="flex items-center gap-2">
                <BedDoubleIcon
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                <span>1. Pilih Tipe Kamar</span>
              </CardTitle>
              <CardDescription>
                Setiap tipe kamar memiliki jadwal ketersediaan dan tarif
                tersendiri. Klik kamar untuk melihat kalendernya seketika.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <div
                role="radiogroup"
                aria-label="Pilihan tipe kamar"
                data-testid="booking-room-selector"
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {rooms.map((room) => {
                  const isSelected = selectedRoom?.id === room.id;
                  const thumb = getRoomPhotos(gallery, room.id)[0] ?? null;

                  return (
                    <button
                      key={room.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-testid={`room-option-${room.slug}`}
                      onClick={() => handleSelectRoom(room)}
                      className={cn(
                        "group flex cursor-pointer items-center gap-3.5 rounded-xl border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isSelected
                          ? "border-primary bg-secondary/75 ring-1 ring-primary/30"
                          : "border-border bg-card hover:border-primary/40 hover:bg-secondary/35"
                      )}
                    >
                      <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary">
                        {thumb ? (
                          <Image
                            src={thumb.public_url}
                            alt={thumb.alt_text}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground">
                            <CameraIcon strokeWidth={1.5} className="size-4" />
                          </div>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {room.name}
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-transparent"
                            )}
                          >
                            <CheckIcon strokeWidth={2.25} className="size-3" />
                          </span>
                        </div>

                        <p className="text-sm font-bold text-primary tabular-nums">
                          {formatRupiah(room.weekday_price)}
                          <span className="text-xs font-normal text-muted-foreground">
                            /malam
                          </span>
                        </p>

                        <p className="inline-flex items-center gap-1.5 truncate text-xs text-muted-foreground tabular-nums">
                          <UsersIcon
                            aria-hidden="true"
                            strokeWidth={1.5}
                            className="size-3 shrink-0"
                          />
                          <span>
                            {room.unit_count > 0 ? `${room.unit_count} unit • ` : ""}
                            Maks. {room.max_guests} tamu
                          </span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedRoom &&
              (selectedRoom.facilities.length > 0 ||
                selectedRoom.highlights.length > 0) ? (
                <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-border bg-secondary/45 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold tracking-[0.06em] text-foreground uppercase">
                      Fasilitas {selectedRoom.name}
                    </p>
                    {selectedRoom.unit_count > 0 ? (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {selectedRoom.unit_count} unit tersedia di tipe ini
                      </span>
                    ) : null}
                  </div>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-foreground/90 sm:grid-cols-3">
                    {(selectedRoom.facilities.length > 0
                      ? selectedRoom.facilities
                      : selectedRoom.highlights
                    ).map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-1.5 leading-snug"
                      >
                        <CheckIcon
                          aria-hidden="true"
                          strokeWidth={1.75}
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {prefillNotice ? (
          <Alert variant="warning">
            <InfoIcon strokeWidth={1.5} />
            <AlertTitle>Tanggal Sebelumnya Perlu Disesuaikan</AlertTitle>
            <AlertDescription>{prefillNotice}</AlertDescription>
          </Alert>
        ) : null}

        <div ref={calendarSectionRef} className="scroll-mt-24">
          <AvailabilityCalendar
            todayIso={availabilityMeta.todayIso}
            rangeTo={availabilityMeta.rangeTo}
            maxNightsOnline={settings.max_nights_online}
            weekdayPrice={activeWeekdayPrice}
            weekendPrice={activeWeekendPrice}
            weekendNights={settings.weekend_nights}
            checkInTime={settings.check_in_time}
            checkOutTime={settings.check_out_time}
            timeZone={settings.timezone}
            unavailableDates={activeUnavailableDates}
            specialRates={Array.from(activeSpecialRates.values()).map((sr) => ({
              room_id: sr.room_id ?? null,
              rate_date: sr.rate_date,
              nightly_price: sr.nightly_price,
              label: sr.label,
            }))}
            checkIn={checkIn}
            checkOut={checkOut}
            onChangeRange={handleRangeChange}
            isRefreshing={isRefreshingAvailability}
            dateError={dateError}
          />
        </div>
      </div>

      {/* Ringkasan Harga Sticky (Kanan 5/12 di Desktop) */}
      <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:self-stretch">
        <BookingPricingSummary
          settings={settings}
          selectedRoom={selectedRoom}
          coverPhoto={activeRoomCoverPhoto}
          checkIn={checkIn}
          checkOut={checkOut}
          guestCount={formValues.guestCount}
          pricing={pricing}
          formId={BOOKING_FORM_ID}
          isSubmitting={isSubmitting}
        />
      </div>

      {/* Langkah 3 (Kiri Bawah): Formulir Data Tamu */}
      <div
        ref={formSectionRef}
        className="scroll-mt-24 lg:col-span-7 lg:col-start-1"
      >
        <GuestBookingForm
          formId={BOOKING_FORM_ID}
          settings={settings}
          selectedRoom={selectedRoom}
          values={formValues}
          fieldErrors={fieldErrors}
          serverError={serverError}
          hasValidDates={Boolean(pricing)}
          isSubmitting={isSubmitting}
          onChangeField={handleChangeField}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
