import {
  formatDateId,
  formatDateRangeId,
  formatDateTimeWib,
  formatRupiah,
} from "@/lib/format";
import { normalizeIndonesianPhone } from "@/lib/phone";
import type { PaymentType } from "@/types/action";

const PAYMENT_TYPE_LABEL: Record<PaymentType, string> = {
  dp: "DP (Uang Muka)",
  pelunasan: "Pelunasan",
  tambahan: "Biaya Tambahan",
  refund: "Pengembalian Dana (Refund)",
};

function buildCheckOrderUrl(siteUrl: string, bookingCode?: string): string {
  const cleanBase = siteUrl.replace(/\/+$/, "");
  if (!bookingCode) {
    return `${cleanBase}/cek-pesanan`;
  }
  return `${cleanBase}/cek-pesanan?kode=${encodeURIComponent(bookingCode)}`;
}

/**
 * Membangun URL Click-to-WhatsApp (`https://wa.me/628...?text=...`).
 * Melempar error jika nomor WhatsApp tujuan bukan nomor Indonesia yang valid.
 */
export function buildWhatsAppUrl(phoneNumber: string, message?: string): string {
  const normalized = normalizeIndonesianPhone(phoneNumber);
  if (!normalized) {
    throw new Error("Nomor WhatsApp tujuan tidak valid.");
  }

  const trimmedMessage = message?.trim();
  if (!trimmedMessage) {
    return `https://wa.me/${normalized}`;
  }

  return `https://wa.me/${normalized}?text=${encodeURIComponent(trimmedMessage)}`;
}

function formatRoomWithUnit(
  roomName?: string | null,
  roomUnitLabel?: string | null
): string | null {
  const cleanRoom = roomName?.trim() || "";
  const cleanUnit = roomUnitLabel?.trim() || "";
  if (cleanRoom && cleanUnit) {
    return `${cleanRoom} — ${cleanUnit}`;
  }
  return cleanRoom || cleanUnit || null;
}

export interface GuestNewBookingWhatsAppParams {
  adminWhatsapp: string;
  bookingCode: string;
  guestName: string;
  roomName?: string | null;
  roomUnitLabel?: string | null;
  checkIn: string;
  checkOut: string;
  nightsCount: number;
  guestCount: number;
  totalAmount: number;
  dpAmount: number;
  siteUrl: string;
  villaName?: string;
}

export function buildGuestNewBookingMessage(
  params: Omit<GuestNewBookingWhatsAppParams, "adminWhatsapp">
): string {
  const villaName = params.villaName ?? "Villa Pondok Rumi";
  const checkOrderUrl = buildCheckOrderUrl(params.siteUrl, params.bookingCode);

  const lines = [
    `Halo Admin ${villaName}, saya ingin mengonfirmasi pemesanan baru:`,
    "",
    `• Kode Booking: ${params.bookingCode}`,
    `• Nama Tamu: ${params.guestName}`,
  ];

  const roomDisplay = formatRoomWithUnit(params.roomName, params.roomUnitLabel);
  if (roomDisplay) {
    lines.push(`• Tipe Kamar: ${roomDisplay}`);
  }

  lines.push(
    `• Tanggal: ${formatDateRangeId(params.checkIn, params.checkOut)} (${params.nightsCount} malam)`,
    `• Jumlah Tamu: ${params.guestCount} orang`,
    `• Total Biaya: ${formatRupiah(params.totalAmount)}`,
    `• Minimal DP: ${formatRupiah(params.dpAmount)}`,
    "",
    `Cek status pesanan: ${checkOrderUrl}`,
    "Terima kasih."
  );

  return lines.join("\n");
}

/**
 * Customer -> Admin: Konfirmasi setelah mengajukan booking baru.
 */
export function buildGuestNewBookingWhatsAppUrl(
  params: GuestNewBookingWhatsAppParams
): string {
  return buildWhatsAppUrl(
    params.adminWhatsapp,
    buildGuestNewBookingMessage(params)
  );
}

export interface GuestProofUploadedWhatsAppParams {
  adminWhatsapp: string;
  bookingCode: string;
  guestName: string;
  paymentType: Exclude<PaymentType, "refund">;
  amount: number;
  villaName?: string;
}

export function buildGuestProofUploadedMessage(
  params: Omit<GuestProofUploadedWhatsAppParams, "adminWhatsapp">
): string {
  const villaName = params.villaName ?? "Villa Pondok Rumi";

  return [
    `Halo Admin ${villaName}, saya telah mengunggah bukti transfer:`,
    "",
    `• Kode Booking: ${params.bookingCode}`,
    `• Nama Tamu: ${params.guestName}`,
    `• Jenis Pembayaran: ${PAYMENT_TYPE_LABEL[params.paymentType]}`,
    `• Nominal: ${formatRupiah(params.amount)}`,
    "",
    "Mohon dibantu verifikasinya ya. Terima kasih.",
  ].join("\n");
}

/**
 * Customer -> Admin: Pemberitahuan bahwa bukti transfer sudah diunggah di /cek-pesanan.
 */
export function buildGuestProofUploadedWhatsAppUrl(
  params: GuestProofUploadedWhatsAppParams
): string {
  return buildWhatsAppUrl(
    params.adminWhatsapp,
    buildGuestProofUploadedMessage(params)
  );
}

export interface AdminDpReminderWhatsAppParams {
  guestWhatsapp: string;
  guestName: string;
  bookingCode: string;
  roomName?: string | null;
  roomUnitLabel?: string | null;
  dpAmount: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  holdExpiresAt: string | Date;
  siteUrl: string;
  villaName?: string;
}

export function buildAdminDpReminderMessage(
  params: Omit<AdminDpReminderWhatsAppParams, "guestWhatsapp">
): string {
  const villaName = params.villaName ?? "Villa Pondok Rumi";
  const checkOrderUrl = buildCheckOrderUrl(params.siteUrl, params.bookingCode);

  const lines = [
    `Halo Kak ${params.guestName},`,
    `Pengingat pembayaran DP untuk pemesanan Anda di ${villaName}:`,
    "",
    `• Kode Booking: ${params.bookingCode}`,
  ];

  const roomDisplay = formatRoomWithUnit(params.roomName, params.roomUnitLabel);
  if (roomDisplay) {
    lines.push(`• Tipe Kamar: ${roomDisplay}`);
  }

  lines.push(
    `• Minimal DP: ${formatRupiah(params.dpAmount)}`,
    `• Rekening Tujuan: ${params.bankName} ${params.bankAccountNumber} a.n. ${params.bankAccountHolder}`,
    `• Batas Waktu Pembayaran: ${formatDateTimeWib(params.holdExpiresAt)}`,
    "",
    `Silakan unggah bukti transfer melalui tautan berikut agar jadwal tetap terkunci:`,
    checkOrderUrl,
    "",
    `Terima kasih — ${villaName}.`
  );

  return lines.join("\n");
}

/**
 * Admin -> Customer (Preset 1): Pengingat pembayaran DP sebelum batas waktu hold habis.
 */
export function buildAdminDpReminderWhatsAppUrl(
  params: AdminDpReminderWhatsAppParams
): string {
  return buildWhatsAppUrl(
    params.guestWhatsapp,
    buildAdminDpReminderMessage(params)
  );
}

export interface AdminBookingConfirmedWhatsAppParams {
  guestWhatsapp: string;
  guestName: string;
  bookingCode: string;
  roomName?: string | null;
  roomUnitLabel?: string | null;
  checkIn: string;
  checkOut: string;
  checkInTime: string;
  address: string;
  mapsUrl?: string | null;
  remainingAmount: number;
  villaName?: string;
}

export function buildAdminBookingConfirmedMessage(
  params: Omit<AdminBookingConfirmedWhatsAppParams, "guestWhatsapp">
): string {
  const villaName = params.villaName ?? "Villa Pondok Rumi";
  const lines = [
    `Halo Kak ${params.guestName},`,
    `Pemesanan Anda di ${villaName} telah *DIKONFIRMASI*.`,
    "",
    `• Kode Booking: ${params.bookingCode}`,
  ];

  const roomDisplay = formatRoomWithUnit(params.roomName, params.roomUnitLabel);
  if (roomDisplay) {
    lines.push(`• Tipe Kamar: ${roomDisplay}`);
  }

  lines.push(
    `• Tanggal Menginap: ${formatDateRangeId(params.checkIn, params.checkOut)}`,
    `• Jam Check-in: mulai pukul ${params.checkInTime} WIB`,
    `• Alamat: ${params.address}`
  );

  if (params.mapsUrl) {
    lines.push(`• Lokasi Google Maps: ${params.mapsUrl}`);
  }

  if (params.remainingAmount > 0) {
    lines.push(`• Sisa Pelunasan: ${formatRupiah(params.remainingAmount)}`);
  } else {
    lines.push("• Status Pembayaran: Lunas");
  }

  lines.push("", `Sampai jumpa di ${villaName}!`);
  return lines.join("\n");
}

/**
 * Admin -> Customer (Preset 2): Konfirmasi booking diterima setelah verifikasi DP/pembayaran.
 */
export function buildAdminBookingConfirmedWhatsAppUrl(
  params: AdminBookingConfirmedWhatsAppParams
): string {
  return buildWhatsAppUrl(
    params.guestWhatsapp,
    buildAdminBookingConfirmedMessage(params)
  );
}

export interface AdminCheckInReminderWhatsAppParams {
  guestWhatsapp: string;
  guestName: string;
  bookingCode: string;
  roomName?: string | null;
  roomUnitLabel?: string | null;
  checkIn: string;
  checkInTime: string;
  address: string;
  mapsUrl?: string | null;
  remainingAmount?: number;
  villaName?: string;
}

export function buildAdminCheckInReminderMessage(
  params: Omit<AdminCheckInReminderWhatsAppParams, "guestWhatsapp">
): string {
  const villaName = params.villaName ?? "Villa Pondok Rumi";
  const lines = [
    `Halo Kak ${params.guestName},`,
    `Mengingatkan bahwa besok jadwal check-in Anda di ${villaName}:`,
    "",
    `• Kode Booking: ${params.bookingCode}`,
  ];

  const roomDisplay = formatRoomWithUnit(params.roomName, params.roomUnitLabel);
  if (roomDisplay) {
    lines.push(`• Tipe Kamar: ${roomDisplay}`);
  }

  lines.push(
    `• Tanggal Check-in: ${formatDateId(params.checkIn, { includeWeekday: true })}`,
    `• Jam Check-in: mulai pukul ${params.checkInTime} WIB`,
    `• Alamat: ${params.address}`
  );

  if (params.mapsUrl) {
    lines.push(`• Lokasi Google Maps: ${params.mapsUrl}`);
  }

  if ((params.remainingAmount ?? 0) > 0) {
    lines.push(
      `• Sisa Pelunasan: ${formatRupiah(params.remainingAmount ?? 0)}`
    );
  }

  lines.push(
    "",
    "Bila ada perkiraan jam kedatangan, silakan kabari kami ya. Terima kasih."
  );
  return lines.join("\n");
}

/**
 * Admin -> Customer (Preset 3): Pengingat Check-in H-1.
 */
export function buildAdminCheckInReminderWhatsAppUrl(
  params: AdminCheckInReminderWhatsAppParams
): string {
  return buildWhatsAppUrl(
    params.guestWhatsapp,
    buildAdminCheckInReminderMessage(params)
  );
}

export interface AdminPaymentRejectedWhatsAppParams {
  guestWhatsapp: string;
  guestName: string;
  bookingCode: string;
  reason: string;
  siteUrl: string;
  villaName?: string;
}

export function buildAdminPaymentRejectedMessage(
  params: Omit<AdminPaymentRejectedWhatsAppParams, "guestWhatsapp">
): string {
  const villaName = params.villaName ?? "Villa Pondok Rumi";
  const checkOrderUrl = buildCheckOrderUrl(params.siteUrl, params.bookingCode);

  return [
    `Halo Kak ${params.guestName},`,
    `Mohon maaf, bukti pembayaran untuk pesanan ${params.bookingCode} di ${villaName} belum dapat kami verifikasi.`,
    "",
    `• Alasan: ${params.reason}`,
    "",
    "Silakan unggah ulang bukti transfer yang sesuai melalui tautan berikut:",
    checkOrderUrl,
    "",
    "Hubungi kami bila membutuhkan bantuan.",
  ].join("\n");
}

/**
 * Admin -> Customer (Preset 4a): Pemberitahuan bukti pembayaran ditolak.
 */
export function buildAdminPaymentRejectedWhatsAppUrl(
  params: AdminPaymentRejectedWhatsAppParams
): string {
  return buildWhatsAppUrl(
    params.guestWhatsapp,
    buildAdminPaymentRejectedMessage(params)
  );
}

export interface AdminBookingCancelledWhatsAppParams {
  guestWhatsapp: string;
  guestName: string;
  bookingCode: string;
  reason: string;
  siteUrl: string;
  villaName?: string;
}

export function buildAdminBookingCancelledMessage(
  params: Omit<AdminBookingCancelledWhatsAppParams, "guestWhatsapp">
): string {
  const villaName = params.villaName ?? "Villa Pondok Rumi";
  const checkOrderUrl = buildCheckOrderUrl(params.siteUrl, params.bookingCode);

  return [
    `Halo Kak ${params.guestName},`,
    `Kami informasikan bahwa pesanan ${params.bookingCode} di ${villaName} telah *DIBATALKAN*.`,
    "",
    `• Keterangan: ${params.reason}`,
    `• Detail pesanan: ${checkOrderUrl}`,
    "",
    "Bila Anda ingin menjadwalkan ulang pada tanggal lain, silakan hubungi kami kembali.",
  ].join("\n");
}

/**
 * Admin -> Customer (Preset 4b): Pemberitahuan pembatalan pemesanan.
 */
export function buildAdminBookingCancelledWhatsAppUrl(
  params: AdminBookingCancelledWhatsAppParams
): string {
  return buildWhatsAppUrl(
    params.guestWhatsapp,
    buildAdminBookingCancelledMessage(params)
  );
}
