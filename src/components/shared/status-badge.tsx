import { Badge } from "@/components/ui/badge";
import type { PaymentSummaryBadge } from "@/lib/pricing";
import type { BookingStatus, PaymentStatus, PaymentType } from "@/types/action";

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  {
    label: string;
    variant: "pending" | "info" | "confirmed" | "neutral" | "danger";
  }
> = {
  awaiting_payment: { label: "Menunggu Pembayaran", variant: "pending" },
  awaiting_confirmation: { label: "Menunggu Konfirmasi", variant: "info" },
  confirmed: { label: "Dikonfirmasi", variant: "confirmed" },
  completed: { label: "Selesai", variant: "neutral" },
  cancelled: { label: "Dibatalkan", variant: "danger" },
  expired: { label: "Kedaluwarsa", variant: "neutral" },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  {
    label: string;
    variant: "pending" | "confirmed" | "danger";
  }
> = {
  pending_verification: { label: "Menunggu Verifikasi", variant: "pending" },
  verified: { label: "Terverifikasi", variant: "confirmed" },
  rejected: { label: "Ditolak", variant: "danger" },
};

export const PAYMENT_TYPE_LABEL: Record<PaymentType, string> = {
  dp: "DP (Uang Muka)",
  pelunasan: "Pelunasan",
  tambahan: "Biaya Tambahan",
  refund: "Refund",
};

const PAYMENT_SUMMARY_VARIANT: Record<
  PaymentSummaryBadge,
  "neutral" | "pending" | "info" | "confirmed"
> = {
  "Belum Bayar": "neutral",
  Sebagian: "pending",
  "DP Masuk": "info",
  Lunas: "confirmed",
};

export function BookingStatusBadge({
  status,
  className,
}: {
  status: BookingStatus;
  className?: string;
}) {
  const meta = BOOKING_STATUS_META[status];
  return (
    <Badge variant={meta.variant} className={className}>
      {meta.label}
    </Badge>
  );
}

export function PaymentStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  const meta = PAYMENT_STATUS_META[status];
  return (
    <Badge variant={meta.variant} className={className}>
      {meta.label}
    </Badge>
  );
}

export function PaymentSummaryBadgeTag({
  badge,
  className,
}: {
  badge: PaymentSummaryBadge;
  className?: string;
}) {
  return (
    <Badge variant={PAYMENT_SUMMARY_VARIANT[badge]} className={className}>
      {badge}
    </Badge>
  );
}
