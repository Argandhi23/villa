import type { BookingPaymentSummary } from "@/lib/pricing";
import type {
  BookingStatus,
  NightlyPriceBreakdownItem,
  PaymentStatus,
  PaymentType,
} from "@/types/action";

export type GuestAllowedPaymentType = Extract<PaymentType, "dp" | "pelunasan">;

export interface GuestPaymentItem {
  id: string;
  payment_type: PaymentType;
  status: PaymentStatus;
  amount: number;
  payment_method: string;
  payment_date: string;
  sender_note: string | null;
  rejection_reason: string | null;
  verified_at: string | null;
  created_at: string;
  has_proof: boolean;
  proof_signed_url: string | null;
  proof_is_pdf: boolean;
}

export interface GuestOrderVillaInfo {
  name: string;
  address: string;
  maps_url: string | null;
  check_in_time: string;
  check_out_time: string;
  timezone: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  payment_notes: string | null;
  whatsapp_number: string;
}

export interface GuestOrderDetail {
  id: string;
  booking_code: string;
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
  confirmed_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  server_now: string;
  payment_summary: BookingPaymentSummary;
  payments: GuestPaymentItem[];
  proof_upload_count: number;
  max_proof_uploads: number;
  can_upload_proof: boolean;
  default_payment_type: GuestAllowedPaymentType;
  default_payment_amount: number;
  villa: GuestOrderVillaInfo;
}

export interface UploadGuestProofResult {
  order: GuestOrderDetail;
  uploadedPayment: {
    id: string;
    payment_type: GuestAllowedPaymentType;
    amount: number;
    status: PaymentStatus;
  };
}
