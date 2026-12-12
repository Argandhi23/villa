import type { PaymentSummaryBadge } from "@/lib/pricing";
import type { BookingStatus, PaymentType } from "@/types/action";

export type ReportPeriodMode = "daily" | "monthly" | "yearly" | "custom";

export type ReportExportFormat = "xlsx" | "csv";

export interface ResolvedReportPeriod {
  mode: ReportPeriodMode;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  date: string; // untuk input mode daily
  month: number; // 1..12 untuk input mode monthly
  year: number; // untuk input mode monthly & yearly
  periodLabel: string;
  rangeNotice: string | null;
}

export interface FinancialReportSummary {
  period_start: string;
  period_end: string;
  total_period_nights: number;
  verified_inflow: number;
  verified_refund: number;
  verified_cash_received: number;
  booking_count: number;
  gross_booking_value: number;
  occupied_nights: number;
  occupancy_rate: number;
  outstanding_balance: number;
}

export interface ReportBookingRow {
  id: string;
  booking_code: string;
  room_name_snapshot?: string;
  room_unit_label_snapshot?: string;
  guest_name: string;
  guest_whatsapp: string;
  check_in: string;
  check_out: string;
  nights_count: number;
  guest_count: number;
  status: BookingStatus;
  source: "website" | "admin_manual";
  subtotal_amount: number;
  discount_amount: number;
  extra_charge_amount: number;
  total_amount: number;
  dp_amount: number;
  net_paid_amount: number;
  remaining_amount: number;
  overpaid_amount: number;
  payment_badge: PaymentSummaryBadge;
}

export interface ReportPaymentRow {
  id: string;
  booking_id: string;
  booking_code: string;
  guest_name: string;
  booking_status: BookingStatus;
  payment_type: PaymentType;
  payment_method: string;
  payment_date: string;
  amount: number;
  signed_amount: number;
  admin_notes: string | null;
  verified_at: string | null;
}

export interface FinancialReportData {
  villaName: string;
  villaAddress: string;
  timeZone: string;
  generatedAtIso: string;
  summary: FinancialReportSummary;
  bookings: ReportBookingRow[];
  payments: ReportPaymentRow[];
}
