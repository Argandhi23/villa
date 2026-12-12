import type { BookingStatus, RateType } from "@/types/action";
import type { BookingPaymentSummary } from "@/lib/pricing";
import type { PublicVillaRoom } from "@/features/villa/types";

export type ScheduleActiveBookingStatus =
  | "awaiting_payment"
  | "awaiting_confirmation"
  | "confirmed";

export interface ScheduleActiveBooking {
  id: string;
  booking_code: string;
  customer_id: string;
  room_id: string;
  room_name_snapshot: string;
  room_unit_id: string;
  room_unit_label_snapshot: string;
  guest_name: string;
  guest_whatsapp: string;
  check_in: string;
  check_out: string;
  nights_count: number;
  guest_count: number;
  status: ScheduleActiveBookingStatus;
  total_amount: number;
  dp_amount: number;
  hold_expires_at: string | null;
  payment_summary: BookingPaymentSummary;
}

export interface ScheduleBlockedDate {
  id: string;
  room_id: string | null;
  room_unit_id: string | null;
  start_date: string;
  end_date: string;
  nights_count: number;
  reason: string;
  created_at: string;
}

export interface ScheduleSpecialRate {
  id: string;
  room_id: string | null;
  rate_date: string;
  nightly_price: number;
  label: string;
  updated_at: string;
}

export interface ScheduleVillaPricingConfig {
  name: string;
  timezone: string;
  weekday_price: number;
  weekend_price: number;
  weekend_nights: number[];
  check_in_time: string;
  check_out_time: string;
}

export interface EffectiveNightlyRate {
  rate_type: RateType;
  label: string;
  price: number;
}

export interface ScheduleDayDetail {
  isoDate: string;
  dayNumber: number;
  isPast: boolean;
  isToday: boolean;
  effectiveRate: EffectiveNightlyRate;
  specialRate: ScheduleSpecialRate | null;
  booking: ScheduleActiveBooking | null;
  bookings: ScheduleActiveBooking[];
  checkingOutBooking: ScheduleActiveBooking | null;
  checkingOutBookings: ScheduleActiveBooking[];
  blockedDates: ScheduleBlockedDate[];
}

export interface AdminSchedulePageData {
  year: number;
  month: number; // 1..12
  todayIso: string;
  villa: ScheduleVillaPricingConfig;
  rooms: PublicVillaRoom[];
  monthBookings: ScheduleActiveBooking[];
  blockedDates: ScheduleBlockedDate[];
  specialRates: ScheduleSpecialRate[];
}

export function isScheduleActiveBookingStatus(
  status: BookingStatus
): status is ScheduleActiveBookingStatus {
  return (
    status === "awaiting_payment" ||
    status === "awaiting_confirmation" ||
    status === "confirmed"
  );
}
