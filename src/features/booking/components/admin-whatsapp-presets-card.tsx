"use client";

import { useMemo, useState } from "react";
import { cn } from "cn";
import { ExternalLinkIcon, MessageCircleIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { CopyButton } from "@/features/booking/components/copy-button";
import type { AdminBookingDetail } from "@/features/booking/admin-types";
import {
  buildAdminBookingCancelledMessage,
  buildAdminBookingCancelledWhatsAppUrl,
  buildAdminBookingConfirmedMessage,
  buildAdminBookingConfirmedWhatsAppUrl,
  buildAdminCheckInReminderMessage,
  buildAdminCheckInReminderWhatsAppUrl,
  buildAdminDpReminderMessage,
  buildAdminDpReminderWhatsAppUrl,
  buildAdminPaymentRejectedMessage,
  buildAdminPaymentRejectedWhatsAppUrl,
} from "@/lib/whatsapp";

interface AdminWhatsAppPresetsCardProps {
  booking: AdminBookingDetail;
}

export function AdminWhatsAppPresetsCard({
  booking,
}: AdminWhatsAppPresetsCardProps) {
  const latestRejectedPayment = booking.payments.find(
    (p) => p.status === "rejected" && p.rejection_reason
  );

  const [preset4Mode, setPreset4Mode] = useState<"rejected" | "cancelled">(
    booking.status === "cancelled" ? "cancelled" : "rejected"
  );
  const [preset4Reason, setPreset4Reason] = useState<string>(() => {
    if (booking.status === "cancelled" && booking.cancellation_reason) {
      return booking.cancellation_reason;
    }
    if (latestRejectedPayment?.rejection_reason) {
      return latestRejectedPayment.rejection_reason;
    }
    return booking.status === "cancelled"
      ? "Pesanan dibatalkan atas konfirmasi bersama."
      : "Bukti transfer belum terbaca jelas atau nominal belum sesuai.";
  });

  const fallbackHoldExpiry = useMemo(() => {
    if (booking.hold_expires_at) {
      return booking.hold_expires_at;
    }
    const anchorMs = new Date(booking.server_now).getTime();
    if (Number.isNaN(anchorMs)) {
      return booking.created_at;
    }
    return new Date(
      anchorMs + booking.villa.hold_hours * 3600 * 1000
    ).toISOString();
  }, [
    booking.created_at,
    booking.hold_expires_at,
    booking.server_now,
    booking.villa.hold_hours,
  ]);

  const effectivePreset4Reason =
    preset4Reason.trim() ||
    (preset4Mode === "cancelled"
      ? "Pesanan dibatalkan oleh pengelola."
      : "Mohon unggah ulang bukti transfer yang sesuai.");

  const presets = useMemo(() => {
    const dpParams = {
      guestWhatsapp: booking.guest_whatsapp,
      guestName: booking.guest_name,
      bookingCode: booking.booking_code,
      roomName: booking.room_name_snapshot,
      roomUnitLabel: booking.room_unit_label_snapshot,
      dpAmount: booking.dp_amount,
      bankName: booking.villa.bank_name,
      bankAccountNumber: booking.villa.bank_account_number,
      bankAccountHolder: booking.villa.bank_account_holder,
      holdExpiresAt: fallbackHoldExpiry,
      siteUrl: booking.site_url,
      villaName: booking.villa.name,
    };

    const confirmedParams = {
      guestWhatsapp: booking.guest_whatsapp,
      guestName: booking.guest_name,
      roomName: booking.room_name_snapshot,
      roomUnitLabel: booking.room_unit_label_snapshot,
      bookingCode: booking.booking_code,
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      checkInTime: booking.villa.check_in_time,
      address: booking.villa.address,
      mapsUrl: booking.villa.maps_url,
      remainingAmount: booking.payment_summary.remaining_amount,
      villaName: booking.villa.name,
    };

    const checkInParams = {
      guestWhatsapp: booking.guest_whatsapp,
      guestName: booking.guest_name,
      roomName: booking.room_name_snapshot,
      roomUnitLabel: booking.room_unit_label_snapshot,
      bookingCode: booking.booking_code,
      checkIn: booking.check_in,
      checkInTime: booking.villa.check_in_time,
      address: booking.villa.address,
      mapsUrl: booking.villa.maps_url,
      remainingAmount: booking.payment_summary.remaining_amount,
      villaName: booking.villa.name,
    };

    const preset4Params = {
      guestWhatsapp: booking.guest_whatsapp,
      guestName: booking.guest_name,
      bookingCode: booking.booking_code,
      reason: effectivePreset4Reason,
      siteUrl: booking.site_url,
      villaName: booking.villa.name,
    };

    return [
      {
        id: "dp_reminder",
        title: "1. Pengingat Pembayaran DP",
        description:
          "Kirim rincian nominal DP, rekening tujuan, batas waktu hold, dan tautan unggah bukti.",
        recommended: booking.status === "awaiting_payment",
        url: buildAdminDpReminderWhatsAppUrl(dpParams),
        message: buildAdminDpReminderMessage(dpParams),
      },
      {
        id: "booking_confirmed",
        title: "2. Konfirmasi Booking Diterima",
        description:
          "Informasikan jadwal telah dikonfirmasi beserta jam check-in, alamat/Maps, dan sisa pelunasan.",
        recommended:
          booking.status === "confirmed" ||
          booking.status === "awaiting_confirmation",
        url: buildAdminBookingConfirmedWhatsAppUrl(confirmedParams),
        message: buildAdminBookingConfirmedMessage(confirmedParams),
      },
      {
        id: "checkin_reminder",
        title: "3. Pengingat Check-in H-1",
        description:
          "Sapa tamu sehari sebelum kedatangan lengkap dengan lokasi dan konfirmasi jam tiba.",
        recommended: false,
        url: buildAdminCheckInReminderWhatsAppUrl(checkInParams),
        message: buildAdminCheckInReminderMessage(checkInParams),
      },
      {
        id: "rejected_or_cancelled",
        title:
          preset4Mode === "cancelled"
            ? "4. Pemberitahuan Pembatalan"
            : "4. Pemberitahuan Bukti Ditolak",
        description:
          preset4Mode === "cancelled"
            ? "Informasikan pembatalan pesanan beserta keterangan dan opsi jadwalkan ulang."
            : "Minta tamu mengunggah ulang bukti transfer dengan alasan penolakan yang jelas.",
        recommended:
          booking.status === "cancelled" || Boolean(latestRejectedPayment),
        url:
          preset4Mode === "cancelled"
            ? buildAdminBookingCancelledWhatsAppUrl(preset4Params)
            : buildAdminPaymentRejectedWhatsAppUrl(preset4Params),
        message:
          preset4Mode === "cancelled"
            ? buildAdminBookingCancelledMessage(preset4Params)
            : buildAdminPaymentRejectedMessage(preset4Params),
      },
    ];
  }, [
    booking.booking_code,
    booking.check_in,
    booking.check_out,
    booking.dp_amount,
    booking.guest_name,
    booking.guest_whatsapp,
    booking.payment_summary.remaining_amount,
    booking.room_name_snapshot,
    booking.room_unit_label_snapshot,
    booking.site_url,
    booking.status,
    booking.villa.address,
    booking.villa.bank_account_holder,
    booking.villa.bank_account_number,
    booking.villa.bank_name,
    booking.villa.check_in_time,
    booking.villa.maps_url,
    booking.villa.name,
    effectivePreset4Reason,
    fallbackHoldExpiry,
    latestRejectedPayment,
    preset4Mode,
  ]);

  return (
    <Card data-testid="admin-whatsapp-presets-card">
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <MessageCircleIcon
            strokeWidth={1.5}
            className="size-4 text-primary"
            aria-hidden="true"
          />
          <span>1-Klik WhatsApp Pelanggan</span>
        </CardTitle>
        <CardDescription>
          Buka WhatsApp dengan 4 template pesan resmi sesuai status pemesanan.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3.5">
        {presets.map((preset, index) => (
          <div key={preset.id} className="flex flex-col gap-2.5">
            {index > 0 ? <Separator /> : null}

            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {preset.title}
                </span>
                {preset.recommended ? (
                  <Badge variant="confirmed">Disarankan</Badge>
                ) : null}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {preset.description}
              </p>
            </div>

            {preset.id === "rejected_or_cancelled" ? (
              <div className="flex flex-col gap-2 rounded-md border border-border bg-secondary/40 p-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPreset4Mode("rejected");
                      if (latestRejectedPayment?.rejection_reason) {
                        setPreset4Reason(
                          latestRejectedPayment.rejection_reason
                        );
                      }
                    }}
                    className={cn(
                      "cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                      preset4Mode === "rejected"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Bukti Ditolak
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreset4Mode("cancelled");
                      if (booking.cancellation_reason) {
                        setPreset4Reason(booking.cancellation_reason);
                      }
                    }}
                    className={cn(
                      "cursor-pointer rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                      preset4Mode === "cancelled"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Pembatalan
                  </button>
                </div>

                <Input
                  type="text"
                  aria-label="Keterangan atau alasan pesan WhatsApp"
                  placeholder="Isi alasan singkat untuk dicantumkan di pesan..."
                  value={preset4Reason}
                  onChange={(e) => setPreset4Reason(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={preset.recommended ? "default" : "outline"}
                size="sm"
                data-testid={`wa-preset-${preset.id}`}
                render={
                  <a
                    href={preset.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                nativeButton={false}
              >
                <ExternalLinkIcon data-icon="inline-start" strokeWidth={1.5} />
                Kirim via WhatsApp
              </Button>

              <CopyButton
                value={preset.message}
                label="Salin Teks"
                copiedLabel="Teks Tersalin"
                variant="ghost"
                size="sm"
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
