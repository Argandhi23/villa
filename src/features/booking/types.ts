import type { BookingStatus, NightlyPriceBreakdownItem } from "@/types/action";

export interface GuestBookingActionInput {
  roomId?: string;
  checkIn: string;
  checkOut: string;
  fullName: string;
  whatsapp: string;
  email?: string;
  guestCount: number;
  specialRequests?: string;
  agreePolicy: boolean;
  /** Hidden honeypot field — harus selalu kosong untuk pengguna manusia. */
  website?: string;
}

export interface GuestBookingReceipt {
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
  special_requests: string | null;
  status: BookingStatus;
  hold_expires_at: string;
  price_breakdown: NightlyPriceBreakdownItem[];
  subtotal_amount: number;
  discount_amount: number;
  extra_charge_amount: number;
  total_amount: number;
  dp_percentage_snapshot: number;
  dp_amount: number;
  created_at: string;
  /** Timestamp server/DB saat konfirmasi dibuat untuk jangkar countdown bebas clock-skew klien. */
  server_now: string;
}
