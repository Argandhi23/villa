"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CalendarPlusIcon,
  PlusIcon,
  UserCheckIcon,
} from "lucide-react";
import { addDaysIso } from "@/features/availability/calendar-utils";
import { createAdminBookingAction } from "@/features/booking/admin-actions";
import { PAYMENT_METHOD_OPTIONS } from "@/features/booking/admin-schemas";
import type { AdminBookingPricingContext } from "@/features/booking/admin-types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { formatDateId, formatRupiah } from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";
import {
  calculateBookingPricing,
  resolveRoomSpecialRates,
} from "@/lib/pricing";

const NEW_CUSTOMER_VALUE = "__new__";
const AUTO_UNIT_VALUE = "__auto__";

const INITIAL_STATUS_LABELS: Record<"awaiting_payment" | "confirmed", string> =
  {
    awaiting_payment: "Menunggu Pembayaran",
    confirmed: "Langsung Dikonfirmasi",
  };

const INITIAL_PAYMENT_TYPE_LABELS: Record<
  "dp" | "pelunasan" | "tambahan",
  string
> = {
  dp: "DP (Uang Muka)",
  pelunasan: "Pelunasan",
  tambahan: "Biaya Tambahan",
};

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) {
    return 0;
  }
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

interface AdminManualBookingDialogProps {
  context: AdminBookingPricingContext;
  defaultOpen?: boolean;
}

export function AdminManualBookingDialog({
  context,
  defaultOpen = false,
}: AdminManualBookingDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);

  const [selectedRoomId, setSelectedRoomId] = useState<string>(
    context.rooms[0]?.id ?? ""
  );
  const [selectedRoomUnitId, setSelectedRoomUnitId] =
    useState<string>(AUTO_UNIT_VALUE);
  const selectedRoom = useMemo(
    () =>
      context.rooms.find((room) => room.id === selectedRoomId) ??
      context.rooms[0] ??
      null,
    [context.rooms, selectedRoomId]
  );
  const availableRoomUnits = useMemo(
    () => selectedRoom?.units ?? [],
    [selectedRoom]
  );

  const activeWeekdayPrice = selectedRoom?.weekday_price ?? context.weekdayPrice;
  const activeWeekendPrice = selectedRoom?.weekend_price ?? context.weekendPrice;
  const activeMaxGuests = selectedRoom?.max_guests ?? context.maxGuests;
  const activeSpecialRates = useMemo(
    () =>
      resolveRoomSpecialRates(context.specialRates, selectedRoom?.id ?? null),
    [context.specialRates, selectedRoom]
  );

  const [selectedCustomerId, setSelectedCustomerId] =
    useState<string>(NEW_CUSTOMER_VALUE);
  const [guestName, setGuestName] = useState("");
  const [guestWhatsapp, setGuestWhatsapp] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestCount, setGuestCount] = useState("2");

  const [checkIn, setCheckIn] = useState(context.todayIso);
  const [checkOut, setCheckOut] = useState(addDaysIso(context.todayIso, 1));

  const [discountInput, setDiscountInput] = useState("0");
  const [discountReason, setDiscountReason] = useState("");
  const [extraChargeInput, setExtraChargeInput] = useState("0");
  const [extraChargeNote, setExtraChargeNote] = useState("");

  const [initialStatus, setInitialStatus] = useState<
    "awaiting_payment" | "confirmed"
  >("awaiting_payment");
  const [recordInitialPayment, setRecordInitialPayment] = useState(false);
  const [initialPaymentType, setInitialPaymentType] = useState<
    "dp" | "pelunasan" | "tambahan"
  >("dp");
  const [initialPaymentAmountInput, setInitialPaymentAmountInput] =
    useState("");
  const [initialPaymentMethod, setInitialPaymentMethod] =
    useState<string>("Transfer Bank");
  const [initialPaymentDate, setInitialPaymentDate] = useState(
    context.todayIso
  );

  const [specialRequests, setSpecialRequests] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const discountAmount = parseRupiahInput(discountInput);
  const extraChargeAmount = parseRupiahInput(extraChargeInput);
  const initialPaymentAmount = parseRupiahInput(initialPaymentAmountInput);

  const pricingPreview = useMemo(() => {
    try {
      const base = calculateBookingPricing({
        checkIn,
        checkOut,
        weekdayPrice: activeWeekdayPrice,
        weekendPrice: activeWeekendPrice,
        weekendNights: context.weekendNights,
        specialRates: activeSpecialRates,
        dpPercentage: context.dpPercentage,
        discountAmount: 0,
        extraChargeAmount,
      });

      if (discountAmount > base.subtotal_amount) {
        return {
          ok: false as const,
          error: `Diskon tidak boleh melebihi subtotal malam (${formatRupiah(base.subtotal_amount)}).`,
        };
      }

      const finalPricing = calculateBookingPricing({
        checkIn,
        checkOut,
        weekdayPrice: activeWeekdayPrice,
        weekendPrice: activeWeekendPrice,
        weekendNights: context.weekendNights,
        specialRates: activeSpecialRates,
        dpPercentage: context.dpPercentage,
        discountAmount,
        extraChargeAmount,
      });

      return { ok: true as const, pricing: finalPricing };
    } catch (error) {
      return {
        ok: false as const,
        error:
          error instanceof Error
            ? error.message
            : "Rentang tanggal belum valid.",
      };
    }
  }, [
    activeSpecialRates,
    activeWeekdayPrice,
    activeWeekendPrice,
    checkIn,
    checkOut,
    context.dpPercentage,
    context.weekendNights,
    discountAmount,
    extraChargeAmount,
  ]);

  const willAutoConfirm =
    recordInitialPayment &&
    pricingPreview.ok &&
    initialPaymentAmount > 0 &&
    initialPaymentAmount >= pricingPreview.pricing.dp_amount;

  function resetForm() {
    setSelectedRoomUnitId(AUTO_UNIT_VALUE);
    setSelectedCustomerId(NEW_CUSTOMER_VALUE);
    setGuestName("");
    setGuestWhatsapp("");
    setGuestEmail("");
    setGuestCount("2");
    setCheckIn(context.todayIso);
    setCheckOut(addDaysIso(context.todayIso, 1));
    setDiscountInput("0");
    setDiscountReason("");
    setExtraChargeInput("0");
    setExtraChargeNote("");
    setInitialStatus("awaiting_payment");
    setRecordInitialPayment(false);
    setInitialPaymentType("dp");
    setInitialPaymentAmountInput("");
    setInitialPaymentMethod("Transfer Bank");
    setInitialPaymentDate(context.todayIso);
    setSpecialRequests("");
    setAdminNotes("");
    setFormError(null);
    setFieldErrors({});
  }

  function handleSelectCustomer(value: string | null) {
    const resolved = value ?? NEW_CUSTOMER_VALUE;
    setSelectedCustomerId(resolved);
    if (resolved === NEW_CUSTOMER_VALUE) {
      return;
    }

    const found = context.customers.find((c) => c.id === resolved);
    if (found) {
      setGuestName(found.full_name);
      setGuestWhatsapp(found.whatsapp_number);
      setGuestEmail(found.email ?? "");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!pricingPreview.ok) {
      setFormError(pricingPreview.error);
      return;
    }

    const parsedGuestCount = Number(guestCount);
    if (parsedGuestCount > activeMaxGuests) {
      setFieldErrors({
        guestCount: [
          `Jumlah tamu maksimal ${activeMaxGuests} orang untuk ${selectedRoom?.name ?? "kamar pilihan"}.`,
        ],
      });
      setFormError(
        `Jumlah tamu tidak boleh melebihi kapasitas maksimal (${activeMaxGuests} orang).`
      );
      return;
    }

    setIsSubmitting(true);

    const result = await createAdminBookingAction({
      roomId: selectedRoom?.id,
      roomUnitId:
        selectedRoomUnitId !== AUTO_UNIT_VALUE ? selectedRoomUnitId : "",
      checkIn,
      checkOut,
      guestName,
      guestWhatsapp,
      guestEmail,
      guestCount: parsedGuestCount,
      specialRequests,
      discountAmount,
      discountReason,
      extraChargeAmount,
      extraChargeNote,
      initialStatus,
      adminNotes,
      recordInitialPayment,
      initialPaymentAmount: recordInitialPayment ? initialPaymentAmount : 0,
      initialPaymentType,
      initialPaymentMethod,
      initialPaymentDate: recordInitialPayment ? initialPaymentDate : "",
    });

    if (!result.ok) {
      setFormError(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSubmitting(false);
      return;
    }

    setOpen(false);
    resetForm();
    setIsSubmitting(false);
    router.push(`/admin/pemesanan/${result.data.id}`);
  }

  const selectedCustomerLabel = useMemo(() => {
    if (selectedCustomerId === NEW_CUSTOMER_VALUE) {
      return "Input tamu baru";
    }
    const found = context.customers.find((c) => c.id === selectedCustomerId);
    return found
      ? `${found.full_name} (${formatWhatsappDisplay(found.whatsapp_number)})`
      : "Input tamu baru";
  }, [context.customers, selectedCustomerId]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen && !isSubmitting) {
          setFormError(null);
          setFieldErrors({});
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="default"
            data-testid="open-manual-booking-button"
          />
        }
      >
        <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
        Booking Manual
      </DialogTrigger>

      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlusIcon
              strokeWidth={1.5}
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>Buat Pemesanan Manual</span>
          </DialogTitle>
          <DialogDescription>
            Catat reservasi dari WhatsApp atau walk-in dengan kalkulasi tarif
            otomatis, diskon negosiasi, biaya tambahan, dan pencatatan DP awal.
          </DialogDescription>
        </DialogHeader>

        <form
          id="manual-booking-form"
          onSubmit={handleSubmit}
          noValidate
          data-testid="manual-booking-form"
          className="flex flex-col gap-5"
        >
          {formError ? (
            <Alert variant="destructive" data-testid="manual-booking-error">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Menyimpan Pemesanan</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          {/* Bagian 1: Data Pelanggan */}
          <div className="flex flex-col gap-3">
            <p className="type-micro">1. Data Tamu</p>

            <FieldGroup className="gap-4">
              {context.customers.length > 0 ? (
                <Field>
                  <FieldLabel htmlFor="manual-existing-customer">
                    Pilih Pelanggan Lama (Opsional)
                  </FieldLabel>
                  <Select
                    value={selectedCustomerId}
                    onValueChange={handleSelectCustomer}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger
                      id="manual-existing-customer"
                      className="w-full"
                    >
                      <SelectValue>{selectedCustomerLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={NEW_CUSTOMER_VALUE}>
                          Input tamu baru
                        </SelectItem>
                        {context.customers.map((customer) => (
                          <SelectItem key={customer.id} value={customer.id}>
                            <UserCheckIcon
                              strokeWidth={1.5}
                              className="size-3.5 text-muted-foreground"
                            />
                            <span>
                              {customer.full_name} &mdash;{" "}
                              {formatWhatsappDisplay(customer.whatsapp_number)}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    Memilih pelanggan lama akan mengisi otomatis nama, WhatsApp,
                    dan email.
                  </FieldDescription>
                </Field>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  data-invalid={Boolean(fieldErrors.guestName) || undefined}
                >
                  <FieldLabel htmlFor="manual-guest-name">
                    Nama Lengkap Tamu
                  </FieldLabel>
                  <Input
                    id="manual-guest-name"
                    name="guestName"
                    placeholder="Contoh: Budi Santoso"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.guestName) || undefined}
                  />
                  {fieldErrors.guestName?.[0] ? (
                    <FieldError>{fieldErrors.guestName[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.guestWhatsapp) || undefined}
                >
                  <FieldLabel htmlFor="manual-guest-wa">
                    Nomor WhatsApp
                  </FieldLabel>
                  <Input
                    id="manual-guest-wa"
                    name="guestWhatsapp"
                    type="tel"
                    inputMode="tel"
                    placeholder="081234567890"
                    value={guestWhatsapp}
                    onChange={(e) => setGuestWhatsapp(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={
                      Boolean(fieldErrors.guestWhatsapp) || undefined
                    }
                  />
                  {fieldErrors.guestWhatsapp?.[0] ? (
                    <FieldError>{fieldErrors.guestWhatsapp[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.guestEmail) || undefined}
                >
                  <FieldLabel htmlFor="manual-guest-email">
                    Email (Opsional)
                  </FieldLabel>
                  <Input
                    id="manual-guest-email"
                    name="guestEmail"
                    type="email"
                    placeholder="tamu@contoh.id"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.guestEmail) || undefined}
                  />
                  {fieldErrors.guestEmail?.[0] ? (
                    <FieldError>{fieldErrors.guestEmail[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.guestCount) || undefined}
                >
                  <FieldLabel htmlFor="manual-guest-count">
                    Jumlah Tamu (Maks. {activeMaxGuests} orang)
                  </FieldLabel>
                  <Input
                    id="manual-guest-count"
                    name="guestCount"
                    type="number"
                    min={1}
                    max={activeMaxGuests}
                    value={guestCount}
                    onChange={(e) => setGuestCount(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.guestCount) || undefined}
                    className="tabular-nums"
                  />
                  {fieldErrors.guestCount?.[0] ? (
                    <FieldError>{fieldErrors.guestCount[0]}</FieldError>
                  ) : null}
                </Field>
              </div>
            </FieldGroup>
          </div>

          <Separator />

          {/* Bagian 2: Tipe Kamar, Jadwal Menginap & Penyesuaian Harga */}
          <div className="flex flex-col gap-3">
            <p className="type-micro">2. Tipe Kamar, Jadwal &amp; Harga</p>

            <FieldGroup className="gap-4">
              {context.rooms.length > 0 ? (
                <Field>
                  <FieldLabel htmlFor="manual-room-id">
                    Pilih Tipe Kamar
                  </FieldLabel>
                  <Select
                    value={selectedRoom?.id ?? ""}
                    onValueChange={(value) => {
                      if (value) {
                        setSelectedRoomId(value);
                        setSelectedRoomUnitId(AUTO_UNIT_VALUE);
                        const nextRoom = context.rooms.find(
                          (r) => r.id === value
                        );
                        if (
                          nextRoom &&
                          Number(guestCount) > nextRoom.max_guests
                        ) {
                          setGuestCount(String(nextRoom.max_guests));
                        }
                      }
                    }}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger id="manual-room-id" className="w-full tabular-nums">
                      <SelectValue>
                        {selectedRoom
                          ? `${selectedRoom.name} — ${formatRupiah(selectedRoom.weekday_price)}/malam (Maks. ${selectedRoom.max_guests} tamu)`
                          : "Pilih tipe kamar"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {context.rooms.map((room) => (
                          <SelectItem
                            key={room.id}
                            value={room.id}
                            className="tabular-nums"
                          >
                            {room.name} — {formatRupiah(room.weekday_price)}/malam
                            (Maks. {room.max_guests} tamu)
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              ) : null}

              {availableRoomUnits.length > 0 ? (
                <Field>
                  <FieldLabel htmlFor="manual-room-unit-id">
                    Nomor Kamar Fisik (Opsional)
                  </FieldLabel>
                  <Select
                    value={selectedRoomUnitId}
                    onValueChange={(value) => {
                      if (value) setSelectedRoomUnitId(value);
                    }}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger id="manual-room-unit-id" className="w-full">
                      <SelectValue>
                        {selectedRoomUnitId === AUTO_UNIT_VALUE
                          ? `Otomatis (Pilih unit tersedia pertama dari ${availableRoomUnits.length} unit)`
                          : (availableRoomUnits.find(
                              (u) => u.id === selectedRoomUnitId
                            )?.unit_label ?? "Otomatis")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={AUTO_UNIT_VALUE}>
                          Otomatis (Pilih unit tersedia pertama)
                        </SelectItem>
                        {availableRoomUnits.map((unit) => (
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
                <Field data-invalid={Boolean(fieldErrors.checkIn) || undefined}>
                  <FieldLabel htmlFor="manual-check-in">
                    Tanggal Check-in
                  </FieldLabel>
                  <Input
                    id="manual-check-in"
                    name="checkIn"
                    type="date"
                    value={checkIn}
                    onChange={(e) => {
                      const nextIn = e.target.value;
                      setCheckIn(nextIn);
                      if (nextIn && checkOut && checkOut <= nextIn) {
                        setCheckOut(addDaysIso(nextIn, 1));
                      }
                    }}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.checkIn) || undefined}
                    className="tabular-nums"
                  />
                  {fieldErrors.checkIn?.[0] ? (
                    <FieldError>{fieldErrors.checkIn[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.checkOut) || undefined}
                >
                  <FieldLabel htmlFor="manual-check-out">
                    Tanggal Check-out
                  </FieldLabel>
                  <Input
                    id="manual-check-out"
                    name="checkOut"
                    type="date"
                    min={checkIn ? addDaysIso(checkIn, 1) : undefined}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.checkOut) || undefined}
                    className="tabular-nums"
                  />
                  {fieldErrors.checkOut?.[0] ? (
                    <FieldError>{fieldErrors.checkOut[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={
                    Boolean(fieldErrors.discountAmount) || undefined
                  }
                >
                  <FieldLabel htmlFor="manual-discount-amount">
                    Diskon Negosiasi (Rp)
                  </FieldLabel>
                  <Input
                    id="manual-discount-amount"
                    name="discountAmount"
                    type="number"
                    min={0}
                    step={50000}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={
                      Boolean(fieldErrors.discountAmount) || undefined
                    }
                    className="tabular-nums"
                  />
                  {fieldErrors.discountAmount?.[0] ? (
                    <FieldError>{fieldErrors.discountAmount[0]}</FieldError>
                  ) : null}
                </Field>

                <Field>
                  <FieldLabel htmlFor="manual-discount-reason">
                    Alasan Diskon (Opsional)
                  </FieldLabel>
                  <Input
                    id="manual-discount-reason"
                    name="discountReason"
                    placeholder="Contoh: Tamu repeat order / negosiasi WA"
                    value={discountReason}
                    onChange={(e) => setDiscountReason(e.target.value)}
                    disabled={isSubmitting}
                  />
                </Field>

                <Field
                  data-invalid={
                    Boolean(fieldErrors.extraChargeAmount) || undefined
                  }
                >
                  <FieldLabel htmlFor="manual-extra-charge-amount">
                    Biaya Tambahan (Rp)
                  </FieldLabel>
                  <Input
                    id="manual-extra-charge-amount"
                    name="extraChargeAmount"
                    type="number"
                    min={0}
                    step={50000}
                    value={extraChargeInput}
                    onChange={(e) => setExtraChargeInput(e.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={
                      Boolean(fieldErrors.extraChargeAmount) || undefined
                    }
                    className="tabular-nums"
                  />
                  {fieldErrors.extraChargeAmount?.[0] ? (
                    <FieldError>{fieldErrors.extraChargeAmount[0]}</FieldError>
                  ) : null}
                </Field>

                <Field>
                  <FieldLabel htmlFor="manual-extra-charge-note">
                    Keterangan Biaya Tambahan (Opsional)
                  </FieldLabel>
                  <Input
                    id="manual-extra-charge-note"
                    name="extraChargeNote"
                    placeholder="Contoh: Extra bed 2 unit / late check-out"
                    value={extraChargeNote}
                    onChange={(e) => setExtraChargeNote(e.target.value)}
                    disabled={isSubmitting}
                  />
                </Field>
              </div>
            </FieldGroup>

            {/* Kalkulasi Harga Real-time */}
            <div
              data-testid="manual-booking-pricing-preview"
              className="rounded-lg border border-border bg-secondary/50 p-4"
            >
              {pricingPreview.ok ? (
                <div className="flex flex-col gap-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-foreground">
                      Rincian Tarif ({pricingPreview.pricing.nights_count}{" "}
                      malam)
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      DP {pricingPreview.pricing.dp_percentage_snapshot}%
                    </span>
                  </div>

                  <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
                    {pricingPreview.pricing.price_breakdown.map((night) => (
                      <li
                        key={night.date}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="tabular-nums">
                          {formatDateId(night.date, { shortMonth: true })}{" "}
                          &bull; {night.label}
                        </span>
                        <span className="font-medium text-foreground tabular-nums">
                          {formatRupiah(night.price)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <Separator />

                  <div className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">
                        Subtotal Malam
                      </span>
                      <span className="font-medium text-foreground tabular-nums">
                        {formatRupiah(pricingPreview.pricing.subtotal_amount)}
                      </span>
                    </div>

                    {pricingPreview.pricing.discount_amount > 0 ? (
                      <div className="flex items-center justify-between text-status-confirmed-foreground">
                        <span>Diskon Negosiasi</span>
                        <span className="font-medium tabular-nums">
                          -{formatRupiah(pricingPreview.pricing.discount_amount)}
                        </span>
                      </div>
                    ) : null}

                    {pricingPreview.pricing.extra_charge_amount > 0 ? (
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          Biaya Tambahan
                        </span>
                        <span className="font-medium text-foreground tabular-nums">
                          +
                          {formatRupiah(
                            pricingPreview.pricing.extra_charge_amount
                          )}
                        </span>
                      </div>
                    ) : null}

                    <div className="mt-1 flex items-center justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                      <span>Total Biaya</span>
                      <span className="tabular-nums">
                        {formatRupiah(pricingPreview.pricing.total_amount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        Minimal DP (
                        {pricingPreview.pricing.dp_percentage_snapshot}%)
                      </span>
                      <span className="font-medium text-primary tabular-nums">
                        {formatRupiah(pricingPreview.pricing.dp_amount)}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-status-danger-foreground">
                  {pricingPreview.error}
                </p>
              )}
            </div>
          </div>

          <Separator />

          {/* Bagian 3: Status & Pembayaran Awal */}
          <div className="flex flex-col gap-3">
            <p className="type-micro">3. Status &amp; Pembayaran Awal</p>

            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="manual-initial-status">
                  Status Awal Pesanan
                </FieldLabel>
                <Select
                  value={initialStatus}
                  onValueChange={(value) => {
                    if (value === "awaiting_payment" || value === "confirmed") {
                      setInitialStatus(value);
                    }
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger id="manual-initial-status" className="w-full">
                    <SelectValue>
                      {INITIAL_STATUS_LABELS[initialStatus]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="awaiting_payment">
                        Menunggu Pembayaran (Hold {context.holdHours} jam)
                      </SelectItem>
                      <SelectItem value="confirmed">
                        Langsung Dikonfirmasi (VIP / Bayar di Tempat)
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field orientation="horizontal">
                <Checkbox
                  id="manual-record-initial-payment"
                  checked={recordInitialPayment}
                  onCheckedChange={(checked) => {
                    const isChecked = checked === true;
                    setRecordInitialPayment(isChecked);
                    if (
                      isChecked &&
                      !initialPaymentAmountInput &&
                      pricingPreview.ok
                    ) {
                      setInitialPaymentAmountInput(
                        String(pricingPreview.pricing.dp_amount)
                      );
                    }
                  }}
                  disabled={isSubmitting}
                />
                <FieldContent>
                  <FieldLabel
                    htmlFor="manual-record-initial-payment"
                    className="cursor-pointer font-medium"
                  >
                    Catat pembayaran awal terverifikasi (DP / Pelunasan)
                  </FieldLabel>
                  <FieldDescription>
                    Bila nominal pembayaran awal mencapai minimal DP, status
                    pesanan otomatis naik menjadi Dikonfirmasi.
                  </FieldDescription>
                </FieldContent>
              </Field>

              {recordInitialPayment ? (
                <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
                  {willAutoConfirm ? (
                    <div className="flex items-center gap-2 text-xs text-status-confirmed-foreground">
                      <Badge variant="confirmed">Otomatis Dikonfirmasi</Badge>
                      <span>
                        Nominal memenuhi minimal DP sehingga pesanan langsung
                        berstatus Dikonfirmasi.
                      </span>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="manual-payment-type">
                        Jenis Pembayaran
                      </FieldLabel>
                      <Select
                        value={initialPaymentType}
                        onValueChange={(value) => {
                          if (
                            value === "dp" ||
                            value === "pelunasan" ||
                            value === "tambahan"
                          ) {
                            setInitialPaymentType(value);
                          }
                        }}
                        disabled={isSubmitting}
                      >
                        <SelectTrigger
                          id="manual-payment-type"
                          className="w-full"
                        >
                          <SelectValue>
                            {INITIAL_PAYMENT_TYPE_LABELS[initialPaymentType]}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="dp">DP (Uang Muka)</SelectItem>
                            <SelectItem value="pelunasan">Pelunasan</SelectItem>
                            <SelectItem value="tambahan">
                              Biaya Tambahan
                            </SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field
                      data-invalid={
                        Boolean(fieldErrors.initialPaymentAmount) || undefined
                      }
                    >
                      <FieldLabel htmlFor="manual-payment-amount">
                        Nominal Diterima (Rp)
                      </FieldLabel>
                      <Input
                        id="manual-payment-amount"
                        name="initialPaymentAmount"
                        type="number"
                        min={1}
                        step={50000}
                        value={initialPaymentAmountInput}
                        onChange={(e) =>
                          setInitialPaymentAmountInput(e.target.value)
                        }
                        disabled={isSubmitting}
                        aria-invalid={
                          Boolean(fieldErrors.initialPaymentAmount) || undefined
                        }
                        className="tabular-nums"
                      />
                      {pricingPreview.ok ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setInitialPaymentType("dp");
                              setInitialPaymentAmountInput(
                                String(pricingPreview.pricing.dp_amount)
                              );
                            }}
                          >
                            Isi DP (
                            {formatRupiah(pricingPreview.pricing.dp_amount)})
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setInitialPaymentType("pelunasan");
                              setInitialPaymentAmountInput(
                                String(pricingPreview.pricing.total_amount)
                              );
                            }}
                          >
                            Isi Lunas (
                            {formatRupiah(pricingPreview.pricing.total_amount)})
                          </Button>
                        </div>
                      ) : null}
                      {fieldErrors.initialPaymentAmount?.[0] ? (
                        <FieldError>
                          {fieldErrors.initialPaymentAmount[0]}
                        </FieldError>
                      ) : null}
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="manual-payment-method">
                        Metode Pembayaran
                      </FieldLabel>
                      <Select
                        value={initialPaymentMethod}
                        onValueChange={(value) => {
                          if (value) {
                            setInitialPaymentMethod(value);
                          }
                        }}
                        disabled={isSubmitting}
                      >
                        <SelectTrigger
                          id="manual-payment-method"
                          className="w-full"
                        >
                          <SelectValue>{initialPaymentMethod}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {PAYMENT_METHOD_OPTIONS.map((method) => (
                              <SelectItem key={method} value={method}>
                                {method}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="manual-payment-date">
                        Tanggal Pembayaran
                      </FieldLabel>
                      <Input
                        id="manual-payment-date"
                        type="date"
                        value={initialPaymentDate}
                        onChange={(e) => setInitialPaymentDate(e.target.value)}
                        disabled={isSubmitting}
                        className="tabular-nums"
                      />
                    </Field>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="manual-special-requests">
                    Permintaan Khusus Tamu (Opsional)
                  </FieldLabel>
                  <Textarea
                    id="manual-special-requests"
                    rows={2}
                    placeholder="Contoh: Datang pukul 15.00 WIB, minta persiapan BBQ"
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    disabled={isSubmitting}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="manual-admin-notes">
                    Catatan Internal Pengelola (Opsional)
                  </FieldLabel>
                  <Textarea
                    id="manual-admin-notes"
                    rows={2}
                    placeholder="Catatan internal hanya terlihat oleh pengelola"
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    disabled={isSubmitting}
                  />
                </Field>
              </div>
            </FieldGroup>
          </div>
        </form>

        <DialogFooter showCloseButton>
          <Button
            type="submit"
            form="manual-booking-form"
            disabled={isSubmitting || !pricingPreview.ok}
            data-testid="manual-booking-submit"
          >
            {isSubmitting ? (
              <>
                <Spinner data-icon="inline-start" />
                Menyimpan...
              </>
            ) : (
              "Simpan Pemesanan Manual"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
