import type {
  BookingPaymentSummary,
  SpecialRateInput,
} from "@/lib/pricing";
import type { PublicVillaRoom } from "@/features/villa/types";
import type {
  BookingStatus,
  NightlyPriceBreakdownItem,
  PaymentStatus,
  PaymentType,
} from "@/types/action";

export interface AdminBookingListFilters {
  q: string;
  status: BookingStatus | "all";
  roomId?: string;
  from: string;
  to: string;
  page: number;
  pageSize: number;
}

export interface AdminBookingListItem {
  id: string;
  booking_code: string;
  customer_id: string;
  room_id: string;
  room_name_snapshot: string;
  room_unit_id: string;
  room_unit_label_snapshot: string;
  guest_name: string;
  guest_whatsapp: string;
  guest_email: string | null;
  check_in: string;
  check_out: string;
  nights_count: number;
  guest_count: number;
  status: BookingStatus;
  source: "website" | "admin_manual";
  hold_expires_at: string | null;
  subtotal_amount: number;
  discount_amount: number;
  extra_charge_amount: number;
  total_amount: number;
  dp_amount: number;
  created_at: string;
  payment_summary: BookingPaymentSummary;
  pending_proofs_count: number;
}

export interface AdminBookingListResult {
  items: AdminBookingListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  todayIso: string;
  timeZone: string;
}

export interface AdminCustomerOption {
  id: string;
  full_name: string;
  whatsapp_number: string;
  email: string | null;
}

export interface AdminBookingPricingContext {
  todayIso: string;
  timeZone: string;
  maxGuests: number;
  weekdayPrice: number;
  weekendPrice: number;
  weekendNights: number[];
  dpPercentage: number;
  holdHours: number;
  checkInTime: string;
  checkOutTime: string;
  specialRates: SpecialRateInput[];
  rooms: PublicVillaRoom[];
  customers: AdminCustomerOption[];
}

export interface AdminBookingPaymentItem {
  id: string;
  payment_type: PaymentType;
  status: PaymentStatus;
  amount: number;
  payment_method: string;
  payment_date: string;
  sender_note: string | null;
  rejection_reason: string | null;
  admin_notes: string | null;
  verified_at: string | null;
  created_at: string;
  has_proof: boolean;
  proof_signed_url: string | null;
  proof_is_pdf: boolean;
}

export interface AdminBookingDetail {
  id: string;
  booking_code: string;
  customer_id: string;
  room_id: string;
  room_name_snapshot: string;
  room_unit_id: string;
  room_unit_label_snapshot: string;
  guest_name: string;
  guest_whatsapp: string;
  guest_email: string | null;
  customer_address: string | null;
  customer_internal_notes: string | null;
  check_in: string;
  check_out: string;
  nights_count: number;
  guest_count: number;
  special_requests: string | null;
  status: BookingStatus;
  source: "website" | "admin_manual";
  hold_expires_at: string | null;
  price_breakdown: NightlyPriceBreakdownItem[];
  subtotal_amount: number;
  discount_amount: number;
  discount_reason: string | null;
  extra_charge_amount: number;
  extra_charge_note: string | null;
  total_amount: number;
  dp_percentage_snapshot: number;
  dp_amount: number;
  cancellation_reason: string | null;
  admin_notes: string | null;
  confirmed_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  server_now: string;
  today_iso: string;
  site_url: string;
  payment_summary: BookingPaymentSummary;
  payments: AdminBookingPaymentItem[];
  villa: {
    name: string;
    address: string;
    maps_url: string | null;
    check_in_time: string;
    check_out_time: string;
    timezone: string;
    weekday_price: number;
    weekend_price: number;
    weekend_nights: number[];
    dp_percentage: number;
    hold_hours: number;
    bank_name: string;
    bank_account_number: string;
    bank_account_holder: string;
  };
  special_rates: SpecialRateInput[];
  rooms: PublicVillaRoom[];
}
