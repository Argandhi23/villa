"use client";

import { useMemo, useRef, useState } from "react";
import { InfoIcon } from "lucide-react";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { calculateBookingPricing } from "@/lib/pricing";
import { refreshPublicAvailabilityAction } from "@/features/availability/actions";
import { AvailabilityCalendar } from "@/features/availability/components/availability-calendar";
import type {
  PublicAvailabilityData,
  PublicVillaBookingSettings,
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
import type { ActionErrorCode } from "@/types/action";

const BOOKING_FORM_ID = "guest-booking-form";

interface BookingFlowClientProps {
  initialAvailability: PublicAvailabilityData;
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
  settings,
  coverPhoto,
  siteUrl,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  prefillNotice: initialPrefillNotice,
}: BookingFlowClientProps) {
  const [availability, setAvailability] =
    useState<PublicAvailabilityData>(initialAvailability);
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
        weekdayPrice: settings.weekday_price,
        weekendPrice: settings.weekend_price,
        weekendNights: settings.weekend_nights,
        specialRates: availability.specialRates,
        dpPercentage: settings.dp_percentage,
        maxNights: settings.max_nights_online,
      });
    } catch {
      return null;
    }
  }, [
    availability.specialRates,
    checkIn,
    checkOut,
    settings.dp_percentage,
    settings.max_nights_online,
    settings.weekday_price,
    settings.weekend_nights,
    settings.weekend_price,
  ]);

  async function refreshAvailability() {
    setIsRefreshingAvailability(true);
    try {
      const result = await refreshPublicAvailabilityAction();
      if (result.ok) {
        setAvailability(result.data);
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

    if (formValues.guestCount > settings.max_guests) {
      const nextFieldErrors = {
        guestCount: [
          `Jumlah tamu maksimal ${settings.max_guests} orang untuk seluruh unit villa.`,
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
          await refreshAvailability();
          calendarSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        } else if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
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
      void refreshAvailability();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleBackToCalendar() {
    await refreshAvailability();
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
      {/* Langkah 1 (Kiri Atas di Desktop, Pertama di Mobile): Kalender Ketersediaan */}
      <div className="flex flex-col gap-6 lg:col-span-7 lg:col-start-1">
        {prefillNotice ? (
          <Alert variant="warning">
            <InfoIcon strokeWidth={1.5} />
            <AlertTitle>Tanggal Sebelumnya Perlu Disesuaikan</AlertTitle>
            <AlertDescription>{prefillNotice}</AlertDescription>
          </Alert>
        ) : null}

        <div ref={calendarSectionRef} className="scroll-mt-24">
          <AvailabilityCalendar
            todayIso={availability.todayIso}
            rangeTo={availability.rangeTo}
            maxNightsOnline={settings.max_nights_online}
            weekdayPrice={settings.weekday_price}
            weekendPrice={settings.weekend_price}
            weekendNights={settings.weekend_nights}
            checkInTime={settings.check_in_time}
            checkOutTime={settings.check_out_time}
            timeZone={settings.timezone}
            unavailableDates={availability.unavailableDates}
            specialRates={availability.specialRates}
            checkIn={checkIn}
            checkOut={checkOut}
            onChangeRange={handleRangeChange}
            isRefreshing={isRefreshingAvailability}
            dateError={dateError}
          />
        </div>
      </div>

      {/* Ringkasan Harga Sticky (Kanan 5/12 di Desktop, tepat di bawah Kalender di Mobile) */}
      <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:self-stretch">
        <BookingPricingSummary
          settings={settings}
          coverPhoto={coverPhoto}
          checkIn={checkIn}
          checkOut={checkOut}
          guestCount={formValues.guestCount}
          pricing={pricing}
          formId={BOOKING_FORM_ID}
          isSubmitting={isSubmitting}
        />
      </div>

      {/* Langkah 2 (Kiri Bawah di Desktop, Ketiga di Mobile): Formulir Data Tamu */}
      <div ref={formSectionRef} className="scroll-mt-24 lg:col-span-7 lg:col-start-1">
        <GuestBookingForm
          formId={BOOKING_FORM_ID}
          settings={settings}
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
