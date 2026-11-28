import { describe, expect, it } from "vitest";
import {
  adminCreateBookingSchema,
  adminRecordPaymentSchema,
  adminRejectPaymentSchema,
  adminRescheduleBookingSchema,
  adminUpdateAdjustmentsSchema,
  adminVerifyPaymentSchema,
  isValidAdminStatusTransition,
  sanitizePostgrestSearchTerm,
} from "@/features/booking/admin-schemas";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("sanitizePostgrestSearchTerm", () => {
  it("menghapus karakter kontrol filter PostgREST namun mempertahankan teks pencarian wajar", () => {
    expect(sanitizePostgrestSearchTerm("  VPR-2611-ABCD  ")).toBe(
      "VPR-2611-ABCD"
    );
    expect(sanitizePostgrestSearchTerm("Budi,status.eq.confirmed()")).toBe(
      "Budi status.eq.confirmed"
    );
    expect(sanitizePostgrestSearchTerm("0812%*\\'\"345")).toBe("0812 345");
  });
});

describe("isValidAdminStatusTransition", () => {
  it("mengizinkan transisi status domain yang sah", () => {
    expect(isValidAdminStatusTransition("awaiting_payment", "confirmed")).toBe(
      true
    );
    expect(
      isValidAdminStatusTransition("awaiting_confirmation", "confirmed")
    ).toBe(true);
    expect(isValidAdminStatusTransition("confirmed", "completed")).toBe(true);
    expect(isValidAdminStatusTransition("awaiting_payment", "cancelled")).toBe(
      true
    );
    expect(
      isValidAdminStatusTransition("awaiting_confirmation", "cancelled")
    ).toBe(true);
    expect(isValidAdminStatusTransition("confirmed", "cancelled")).toBe(true);
  });

  it("menolak transisi status yang tidak sah", () => {
    expect(isValidAdminStatusTransition("awaiting_payment", "completed")).toBe(
      false
    );
    expect(isValidAdminStatusTransition("cancelled", "confirmed")).toBe(false);
    expect(isValidAdminStatusTransition("expired", "confirmed")).toBe(false);
    expect(isValidAdminStatusTransition("completed", "cancelled")).toBe(false);
  });
});

describe("Admin booking Zod schemas", () => {
  it("memvalidasi payload booking manual dengan diskon, biaya tambahan, dan DP awal", () => {
    const valid = adminCreateBookingSchema.safeParse({
      checkIn: "2026-12-10",
      checkOut: "2026-12-12",
      guestName: "Budi Santoso",
      guestWhatsapp: "0812-3456-7890",
      guestEmail: "budi@contoh.id",
      guestCount: 6,
      discountAmount: 250000,
      discountReason: "Tamu langganan",
      extraChargeAmount: 150000,
      extraChargeNote: "Extra bed 1 unit",
      initialStatus: "confirmed",
      recordInitialPayment: true,
      initialPaymentAmount: 1500000,
      initialPaymentType: "dp",
      initialPaymentMethod: "Transfer Bank",
      initialPaymentDate: "2026-11-28",
    });

    expect(valid.success).toBe(true);
  });

  it("menolak booking manual jika checkOut <= checkIn atau pembayaran awal 0 saat diaktifkan", () => {
    const invalid = adminCreateBookingSchema.safeParse({
      checkIn: "2026-12-12",
      checkOut: "2026-12-12",
      guestName: "Budi Santoso",
      guestWhatsapp: "081234567890",
      guestCount: 2,
      initialStatus: "awaiting_payment",
      recordInitialPayment: true,
      initialPaymentAmount: 0,
    });

    expect(invalid.success).toBe(false);
  });

  it("memvalidasi reschedule, penyesuaian diskon/biaya tambahan, dan verifikasi/penolakan pembayaran", () => {
    expect(
      adminRescheduleBookingSchema.safeParse({
        bookingId: VALID_UUID,
        newCheckIn: "2026-12-15",
        newCheckOut: "2026-12-17",
        recalculatePrice: true,
        reason: "Permintaan tamu",
      }).success
    ).toBe(true);

    expect(
      adminRescheduleBookingSchema.safeParse({
        bookingId: VALID_UUID,
        newCheckIn: "2026-12-17",
        newCheckOut: "2026-12-15",
        recalculatePrice: true,
      }).success
    ).toBe(false);

    expect(
      adminUpdateAdjustmentsSchema.safeParse({
        bookingId: VALID_UUID,
        discountAmount: 200000,
        discountReason: "Promo akhir tahun",
        extraChargeAmount: 100000,
        extraChargeNote: "Late check-out",
      }).success
    ).toBe(true);

    expect(
      adminVerifyPaymentSchema.safeParse({
        paymentId: VALID_UUID,
        bookingId: VALID_UUID,
        verifiedAmount: 1750000,
        paymentMethod: "Transfer Bank",
      }).success
    ).toBe(true);

    expect(
      adminRejectPaymentSchema.safeParse({
        paymentId: VALID_UUID,
        bookingId: VALID_UUID,
        rejectionReason: "No",
      }).success
    ).toBe(false);

    expect(
      adminRecordPaymentSchema.safeParse({
        bookingId: VALID_UUID,
        paymentType: "refund",
        amount: 500000,
        paymentMethod: "Transfer Bank",
        paymentDate: "2026-11-28",
      }).success
    ).toBe(true);
  });
});
