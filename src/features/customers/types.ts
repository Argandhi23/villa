import type { BookingPaymentSummary } from "@/lib/pricing";
import type { BookingStatus } from "@/types/action";

export interface AdminCustomerListItem {
  id: string;
  full_name: string;
  whatsapp_number: string;
  email: string | null;
  address: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
  booking_count: number;
  active_or_completed_count: number;
  verified_spend: number;
}

export interface AdminCustomerListFilters {
  q: string;
  page: number;
  pageSize: number;
}

export interface AdminCustomerListResult {
  items: AdminCustomerListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  villaName: string;
}

export interface AdminCustomerBookingHistoryItem {
  id: string;
  booking_code: string;
  room_name_snapshot: string;
  room_unit_label_snapshot: string;
  check_in: string;
  check_out: string;
  nights_count: number;
  guest_count: number;
  status: BookingStatus;
  source: "website" | "admin_manual";
  total_amount: number;
  dp_amount: number;
  created_at: string;
  payment_summary: BookingPaymentSummary;
}

export interface AdminCustomerDetail {
  id: string;
  full_name: string;
  whatsapp_number: string;
  email: string | null;
  address: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
  villaName: string;
  timeZone: string;
  booking_count: number;
  verified_spend: number;
  latest_check_in: string | null;
  bookings: AdminCustomerBookingHistoryItem[];
}
