import type { BookingStatus, PaymentStatus, PaymentType } from "@/types/action";

export interface AdminPaymentLedgerFilters {
  q: string;
  status: PaymentStatus | "all";
  paymentType: PaymentType | "all";
  paymentMethod: string; // "all" atau nama metode tertentu
  from: string; // YYYY-MM-DD atau ""
  to: string; // YYYY-MM-DD atau ""
  page: number;
  pageSize: number;
}

export interface AdminPaymentLedgerItem {
  id: string;
  booking_id: string;
  booking_code: string;
  room_name_snapshot: string;
  room_unit_label_snapshot: string;
  guest_name: string;
  guest_whatsapp: string;
  booking_status: BookingStatus;
  booking_check_in: string;
  booking_check_out: string;
  booking_total_amount: number;
  booking_dp_amount: number;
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

export interface AdminPaymentLedgerTotals {
  verifiedInflow: number;
  verifiedRefund: number;
  verifiedNet: number;
  pendingCountInFilter: number;
  pendingAmountInFilter: number;
}

export interface AdminPaymentLedgerResult {
  items: AdminPaymentLedgerItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  pendingVerificationCount: number;
  totals: AdminPaymentLedgerTotals;
  availableMethods: string[];
  todayIso: string;
  timeZone: string;
}

export interface AdminBookingPickerOption {
  id: string;
  booking_code: string;
  room_name_snapshot: string;
  room_unit_label_snapshot: string;
  guest_name: string;
  guest_whatsapp: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  total_amount: number;
  dp_amount: number;
  net_paid_amount: number;
  remaining_amount: number;
  overpaid_amount: number;
}
