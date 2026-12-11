import type { SpecialRateInput } from "@/lib/pricing";
import type {
  PublicVillaGalleryItem,
  PublicVillaRoom,
} from "@/features/villa/types";

export type UnavailableReason = "booked" | "blocked";

export interface UnavailableDateEntry {
  date: string;
  reason: UnavailableReason;
}

export interface PublicSpecialRate extends SpecialRateInput {
  room_id: string | null;
  rate_date: string;
  nightly_price: number;
  label: string;
}

export interface PublicVillaBookingSettings {
  name: string;
  tagline: string;
  address: string;
  maps_url: string | null;
  max_guests: number;
  bedrooms: number;
  bathrooms: number;
  check_in_time: string;
  check_out_time: string;
  timezone: string;
  weekday_price: number;
  weekend_price: number;
  weekend_nights: number[];
  dp_percentage: number;
  hold_hours: number;
  max_nights_online: number;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  payment_notes: string | null;
  whatsapp_number: string;
  booking_policy: string;
  cancellation_policy: string;
}

export interface VillaCoverPhoto {
  storage_path: string;
  public_url: string;
  alt_text: string;
}

export interface PublicAvailabilityData {
  todayIso: string;
  rangeFrom: string;
  rangeTo: string;
  unavailableDates: UnavailableDateEntry[];
  specialRates: PublicSpecialRate[];
}

export interface BookingPageInitialData extends PublicAvailabilityData {
  settings: PublicVillaBookingSettings;
  rooms: PublicVillaRoom[];
  gallery: PublicVillaGalleryItem[];
  unavailableByRoomId: Record<string, UnavailableDateEntry[]>;
  coverPhoto: VillaCoverPhoto | null;
}

export interface PrefillResolutionResult {
  checkIn: string | null;
  checkOut: string | null;
  guests: number;
  notice: string | null;
}
