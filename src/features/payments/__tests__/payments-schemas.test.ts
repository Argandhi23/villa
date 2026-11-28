import { describe, expect, it } from "vitest";
import {
  evaluateGuestProofEligibility,
  guestLookupSchema,
  guestProofUploadFieldsSchema,
} from "@/features/payments/schemas";

describe("guestLookupSchema", () => {
  it("menormalkan kode booking ke huruf besar dan menerima nomor WA Indonesia valid", () => {
    const parsed = guestLookupSchema.safeParse({
      bookingCode: "  vpr-2611-abcd  ",
      whatsapp: "0812-3456-7890",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.bookingCode).toBe("VPR-2611-ABCD");
      expect(parsed.data.whatsapp).toBe("0812-3456-7890");
    }
  });

  it("menolak kode kosong atau nomor WA tidak valid", () => {
    expect(
      guestLookupSchema.safeParse({ bookingCode: "", whatsapp: "081234567890" })
        .success
    ).toBe(false);
    expect(
      guestLookupSchema.safeParse({
        bookingCode: "VPR-2611-ABCD",
        whatsapp: "0215551234",
      }).success
    ).toBe(false);
  });
});

describe("guestProofUploadFieldsSchema", () => {
  it("hanya mengizinkan jenis pembayaran tamu dp atau pelunasan", () => {
    expect(
      guestProofUploadFieldsSchema.safeParse({
        bookingCode: "VPR-2611-ABCD",
        whatsapp: "+62 812 3456 7890",
        paymentType: "dp",
        amount: "1750000",
        senderNote: "Transfer BCA a.n. Budi",
      }).success
    ).toBe(true);

    expect(
      guestProofUploadFieldsSchema.safeParse({
        bookingCode: "VPR-2611-ABCD",
        whatsapp: "081234567890",
        paymentType: "pelunasan",
        amount: 2_000_000,
      }).success
    ).toBe(true);

    // Dilarang: tambahan / refund untuk tamu
    expect(
      guestProofUploadFieldsSchema.safeParse({
        bookingCode: "VPR-2611-ABCD",
        whatsapp: "081234567890",
        paymentType: "tambahan",
        amount: 500_000,
      }).success
    ).toBe(false);

    expect(
      guestProofUploadFieldsSchema.safeParse({
        bookingCode: "VPR-2611-ABCD",
        whatsapp: "081234567890",
        paymentType: "refund",
        amount: 500_000,
      }).success
    ).toBe(false);

    // Dilarang: nominal <= 0
    expect(
      guestProofUploadFieldsSchema.safeParse({
        bookingCode: "VPR-2611-ABCD",
        whatsapp: "081234567890",
        paymentType: "dp",
        amount: 0,
      }).success
    ).toBe(false);
  });
});

describe("evaluateGuestProofEligibility", () => {
  it("mengizinkan upload untuk awaiting_payment dengan default DP penuh", () => {
    const result = evaluateGuestProofEligibility({
      bookingStatus: "awaiting_payment",
      dpAmount: 2_000_000,
      netPaidAmount: 0,
      remainingAmount: 4_000_000,
      proofUploadCount: 0,
    });

    expect(result.canUploadProof).toBe(true);
    expect(result.defaultPaymentType).toBe("dp");
    expect(result.defaultPaymentAmount).toBe(2_000_000);
  });

  it("mengubah default ke pelunasan saat confirmed dengan sisa tagihan > 0", () => {
    const result = evaluateGuestProofEligibility({
      bookingStatus: "confirmed",
      dpAmount: 2_000_000,
      netPaidAmount: 2_000_000,
      remainingAmount: 2_000_000,
      proofUploadCount: 1,
    });

    expect(result.canUploadProof).toBe(true);
    expect(result.defaultPaymentType).toBe("pelunasan");
    expect(result.defaultPaymentAmount).toBe(2_000_000);
  });

  it("menolak upload saat confirmed sudah lunas, cancelled/expired, atau mencapai batas 5 file", () => {
    expect(
      evaluateGuestProofEligibility({
        bookingStatus: "confirmed",
        dpAmount: 2_000_000,
        netPaidAmount: 4_000_000,
        remainingAmount: 0,
        proofUploadCount: 2,
      }).canUploadProof
    ).toBe(false);

    expect(
      evaluateGuestProofEligibility({
        bookingStatus: "expired",
        dpAmount: 2_000_000,
        netPaidAmount: 0,
        remainingAmount: 0,
        proofUploadCount: 0,
      }).canUploadProof
    ).toBe(false);

    expect(
      evaluateGuestProofEligibility({
        bookingStatus: "awaiting_confirmation",
        dpAmount: 2_000_000,
        netPaidAmount: 0,
        remainingAmount: 4_000_000,
        proofUploadCount: 5,
      }).canUploadProof
    ).toBe(false);
  });
});
