import { describe, expect, it } from "vitest";
import {
  buildAdminBookingCancelledWhatsAppUrl,
  buildAdminBookingConfirmedWhatsAppUrl,
  buildAdminCheckInReminderWhatsAppUrl,
  buildAdminDpReminderWhatsAppUrl,
  buildAdminPaymentRejectedWhatsAppUrl,
  buildGuestNewBookingWhatsAppUrl,
  buildGuestProofUploadedWhatsAppUrl,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";

function decodeWhatsAppText(url: string): string {
  const parsed = new URL(url);
  return parsed.searchParams.get("text") ?? "";
}

describe("buildWhatsAppUrl", () => {
  it("membangun URL wa.me valid dengan nomor ternormalisasi dan pesan ter-encode", () => {
    const url = buildWhatsAppUrl("0812-3456-7890", "Halo Villa!");
    expect(url).toBe("https://wa.me/6281234567890?text=Halo%20Villa!");
    expect(decodeWhatsAppText(url)).toBe("Halo Villa!");
  });

  it("mengembalikan URL tanpa query text bila pesan kosong atau tidak diisi", () => {
    expect(buildWhatsAppUrl("+62 812 3456 7890")).toBe(
      "https://wa.me/6281234567890"
    );
    expect(buildWhatsAppUrl("6281234567890", "   ")).toBe(
      "https://wa.me/6281234567890"
    );
  });

  it("melempar error bila nomor WhatsApp tidak valid", () => {
    expect(() => buildWhatsAppUrl("021-5551234", "Halo")).toThrow();
    expect(() => buildWhatsAppUrl("abc", "Halo")).toThrow();
  });
});

describe("Template Click-to-WhatsApp Customer -> Admin", () => {
  it("membangun URL konfirmasi booking baru lengkap dengan rincian & link /cek-pesanan", () => {
    const url = buildGuestNewBookingWhatsAppUrl({
      adminWhatsapp: "0812-9999-8888",
      bookingCode: "VPR-2612-0042",
      guestName: "Budi Santoso",
      checkIn: "2026-12-18",
      checkOut: "2026-12-20",
      nightsCount: 2,
      guestCount: 6,
      totalAmount: 4_500_000,
      dpAmount: 2_250_000,
      siteUrl: "https://villa.id/",
    });

    expect(url.startsWith("https://wa.me/6281299998888?text=")).toBe(true);
    const text = decodeWhatsAppText(url);
    expect(text).toContain("VPR-2612-0042");
    expect(text).toContain("Budi Santoso");
    expect(text).toContain("2 malam");
    expect(text).toContain("6 orang");
    expect(text).toContain("Rp 4.500.000");
    expect(text).toContain("Rp 2.250.000");
    expect(text).toContain(
      "https://villa.id/cek-pesanan?kode=VPR-2612-0042"
    );
  });

  it("menyertakan tipe kamar dan nomor unit fisik pada template konfirmasi booking baru", () => {
    const url = buildGuestNewBookingWhatsAppUrl({
      adminWhatsapp: "+62 817-6652-835",
      bookingCode: "VPR-2612-0043",
      guestName: "Rina Wulandari",
      roomName: "Kamar Deluxe (No. 5, 6, 7, 8)",
      roomUnitLabel: "Kamar 5",
      checkIn: "2026-12-18",
      checkOut: "2026-12-20",
      nightsCount: 2,
      guestCount: 2,
      totalAmount: 500_000,
      dpAmount: 250_000,
      siteUrl: "https://villa.id",
    });

    expect(url.startsWith("https://wa.me/628176652835?text=")).toBe(true);
    const text = decodeWhatsAppText(url);
    expect(text).toContain("Tipe Kamar: Kamar Deluxe (No. 5, 6, 7, 8) — Kamar 5");
  });

  it("membangun URL pemberitahuan unggah bukti pembayaran", () => {
    const url = buildGuestProofUploadedWhatsAppUrl({
      adminWhatsapp: "+62 812-9999-8888",
      bookingCode: "VPR-2612-0042",
      guestName: "Budi Santoso",
      paymentType: "dp",
      amount: 2_250_000,
    });

    expect(url.startsWith("https://wa.me/6281299998888?text=")).toBe(true);
    const text = decodeWhatsAppText(url);
    expect(text).toContain("VPR-2612-0042");
    expect(text).toContain("DP (Uang Muka)");
    expect(text).toContain("Rp 2.250.000");
  });
});

describe("Template Click-to-WhatsApp Admin -> Customer (4 Preset)", () => {
  it("Preset 1: Pengingat Pembayaran DP menyertakan rekening, batas waktu WIB, dan link cek pesanan", () => {
    const url = buildAdminDpReminderWhatsAppUrl({
      guestWhatsapp: "0813-1111-2222",
      guestName: "Siti Rahma",
      bookingCode: "VPR-2612-0099",
      dpAmount: 1_750_000,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "Pengelola Villa",
      holdExpiresAt: "2026-12-10T07:30:00Z", // 14:30 WIB
      siteUrl: "https://villa.id",
    });

    expect(url.startsWith("https://wa.me/6281311112222?text=")).toBe(true);
    const text = decodeWhatsAppText(url);
    expect(text).toContain("Siti Rahma");
    expect(text).toContain("VPR-2612-0099");
    expect(text).toContain("Rp 1.750.000");
    expect(text).toContain("BCA 1234567890");
    expect(text).toContain("WIB");
    expect(text).toContain(
      "https://villa.id/cek-pesanan?kode=VPR-2612-0099"
    );
  });

  it("Preset 2: Konfirmasi Booking menampilkan sisa pelunasan atau Lunas", () => {
    const withRemaining = buildAdminBookingConfirmedWhatsAppUrl({
      guestWhatsapp: "6281311112222",
      guestName: "Siti Rahma",
      bookingCode: "VPR-2612-0099",
      checkIn: "2026-12-18",
      checkOut: "2026-12-20",
      checkInTime: "14:00",
      address: "Jl. Raya Puncak No. 12, Bogor",
      mapsUrl: "https://maps.google.com/?q=villa-cisarua",
      remainingAmount: 2_250_000,
    });
    const textRemaining = decodeWhatsAppText(withRemaining);
    expect(textRemaining).toContain("DIKONFIRMASI");
    expect(textRemaining).toContain("14:00 WIB");
    expect(textRemaining).toContain("https://maps.google.com/?q=villa-cisarua");
    expect(textRemaining).toContain("Rp 2.250.000");

    const paidFull = buildAdminBookingConfirmedWhatsAppUrl({
      guestWhatsapp: "6281311112222",
      guestName: "Siti Rahma",
      bookingCode: "VPR-2612-0099",
      checkIn: "2026-12-18",
      checkOut: "2026-12-20",
      checkInTime: "14:00",
      address: "Jl. Raya Puncak No. 12, Bogor",
      remainingAmount: 0,
    });
    expect(decodeWhatsAppText(paidFull)).toContain("Status Pembayaran: Lunas");
  });

  it("Preset 3: Pengingat Check-in H-1 menyertakan hari, jam check-in, dan alamat", () => {
    const url = buildAdminCheckInReminderWhatsAppUrl({
      guestWhatsapp: "0813-1111-2222",
      guestName: "Siti Rahma",
      bookingCode: "VPR-2612-0099",
      checkIn: "2026-12-18",
      checkInTime: "14:00",
      address: "Jl. Raya Puncak No. 12, Bogor",
      remainingAmount: 1_500_000,
    });

    const text = decodeWhatsAppText(url);
    expect(text).toContain("besok jadwal check-in");
    expect(text).toContain("Jumat");
    expect(text).toContain("14:00 WIB");
    expect(text).toContain("Rp 1.500.000");
  });

  it("Preset 4: Penolakan Bukti & Pembatalan menyertakan alasan serta link /cek-pesanan", () => {
    const rejectedUrl = buildAdminPaymentRejectedWhatsAppUrl({
      guestWhatsapp: "0813-1111-2222",
      guestName: "Siti Rahma",
      bookingCode: "VPR-2612-0099",
      reason: "Nominal transfer tidak sesuai dengan jumlah DP minimal.",
      siteUrl: "https://villa.id",
    });
    const rejectedText = decodeWhatsAppText(rejectedUrl);
    expect(rejectedText).toContain("belum dapat kami verifikasi");
    expect(rejectedText).toContain("Nominal transfer tidak sesuai");
    expect(rejectedText).toContain(
      "https://villa.id/cek-pesanan?kode=VPR-2612-0099"
    );

    const cancelledUrl = buildAdminBookingCancelledWhatsAppUrl({
      guestWhatsapp: "0813-1111-2222",
      guestName: "Siti Rahma",
      bookingCode: "VPR-2612-0099",
      reason: "Permintaan pembatalan oleh tamu.",
      siteUrl: "https://villa.id",
    });
    const cancelledText = decodeWhatsAppText(cancelledUrl);
    expect(cancelledText).toContain("DIBATALKAN");
    expect(cancelledText).toContain("Permintaan pembatalan oleh tamu.");
  });
});
