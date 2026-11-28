import { describe, expect, it } from "vitest";
import {
  adminPaymentManualRecordSchema,
  adminPaymentRejectSchema,
  adminPaymentVerifySchema,
  buildAdminPaymentHref,
  computeSuggestedManualPayment,
  parseAdminPaymentSearchParams,
  sanitizePaymentSearchTerm,
} from "@/features/payments/admin-schemas";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("sanitizePaymentSearchTerm", () => {
  it("menghapus karakter kontrol PostgREST dan merapikan spasi", () => {
    expect(sanitizePaymentSearchTerm("  VPR-2611-ABCD  ")).toBe(
      "VPR-2611-ABCD"
    );
    expect(sanitizePaymentSearchTerm("Siti,status.eq.verified()")).toBe(
      "Siti status.eq.verified"
    );
    expect(sanitizePaymentSearchTerm("0812%*\\'\"999")).toBe("0812 999");
  });
});

describe("parseAdminPaymentSearchParams & buildAdminPaymentHref", () => {
  it("mengembalikan default yang aman saat parameter kosong atau tidak valid", () => {
    expect(
      parseAdminPaymentSearchParams({
        status: "pending", // alias terlarang
        payment_type: "installment", // alias terlarang
        from: "2026-02-30", // tanggal tidak valid
        to: "bukan-tanggal",
        page: "-3",
      })
    ).toEqual({
      q: "",
      status: "all",
      paymentType: "all",
      paymentMethod: "all",
      from: "",
      to: "",
      page: 1,
    });
  });

  it("mem-parse filter valid dan menukar otomatis jika from > to", () => {
    const parsed = parseAdminPaymentSearchParams({
      q: "VPR-2611",
      status: "pending_verification",
      payment_type: "dp",
      payment_method: "Transfer Bank",
      from: "2026-12-20",
      to: "2026-12-01",
      page: "2",
    });

    expect(parsed).toEqual({
      q: "VPR-2611",
      status: "pending_verification",
      paymentType: "dp",
      paymentMethod: "Transfer Bank",
      from: "2026-12-01",
      to: "2026-12-20",
      page: 2,
    });

    expect(buildAdminPaymentHref(parsed)).toBe(
      "/admin/pembayaran?q=VPR-2611&status=pending_verification&payment_type=dp&payment_method=Transfer+Bank&from=2026-12-01&to=2026-12-20&page=2"
    );
  });

  it("menghapus parameter default dari URL kanonik", () => {
    expect(
      buildAdminPaymentHref({
        q: "   ",
        status: "all",
        paymentType: "all",
        paymentMethod: "all",
        from: "",
        to: "",
        page: 1,
      })
    ).toBe("/admin/pembayaran");
  });
});

describe("computeSuggestedManualPayment", () => {
  it("menyarankan DP saat pembayaran bersih masih di bawah minimal DP", () => {
    expect(
      computeSuggestedManualPayment({
        status: "awaiting_payment",
        dp_amount: 1_750_000,
        net_paid_amount: 500_000,
        remaining_amount: 3_000_000,
        overpaid_amount: 0,
      })
    ).toEqual({
      paymentType: "dp",
      amount: 1_250_000,
      canRecordInflow: true,
    });
  });

  it("menyarankan pelunasan saat DP terpenuhi dan masih ada sisa tagihan", () => {
    expect(
      computeSuggestedManualPayment({
        status: "confirmed",
        dp_amount: 1_750_000,
        net_paid_amount: 1_750_000,
        remaining_amount: 1_750_000,
        overpaid_amount: 0,
      })
    ).toEqual({
      paymentType: "pelunasan",
      amount: 1_750_000,
      canRecordInflow: true,
    });
  });

  it("menyarankan refund saat terjadi kelebihan bayar atau pesanan dibatalkan", () => {
    expect(
      computeSuggestedManualPayment({
        status: "confirmed",
        dp_amount: 1_000_000,
        net_paid_amount: 2_500_000,
        remaining_amount: 0,
        overpaid_amount: 500_000,
      })
    ).toEqual({
      paymentType: "refund",
      amount: 500_000,
      canRecordInflow: true,
    });

    expect(
      computeSuggestedManualPayment({
        status: "cancelled",
        dp_amount: 1_000_000,
        net_paid_amount: 1_000_000,
        remaining_amount: 0,
        overpaid_amount: 0,
      })
    ).toEqual({
      paymentType: "refund",
      amount: 1_000_000,
      canRecordInflow: false,
    });
  });
});

describe("Admin payment Zod schemas", () => {
  it("memvalidasi payload verifikasi, penolakan, dan pencatatan manual", () => {
    expect(
      adminPaymentVerifySchema.safeParse({
        paymentId: VALID_UUID,
        verifiedAmount: 1_750_000,
        paymentMethod: "Transfer Bank",
        adminNotes: "Mutasi BCA cocok",
      }).success
    ).toBe(true);

    expect(
      adminPaymentVerifySchema.safeParse({
        paymentId: VALID_UUID,
        verifiedAmount: 0,
        paymentMethod: "Transfer Bank",
      }).success
    ).toBe(false);

    expect(
      adminPaymentRejectSchema.safeParse({
        paymentId: VALID_UUID,
        rejectionReason: "Nominal tidak sesuai mutasi rekening",
      }).success
    ).toBe(true);

    expect(
      adminPaymentRejectSchema.safeParse({
        paymentId: VALID_UUID,
        rejectionReason: "No",
      }).success
    ).toBe(false);

    expect(
      adminPaymentManualRecordSchema.safeParse({
        bookingId: VALID_UUID,
        paymentType: "pelunasan",
        amount: 2_000_000,
        paymentMethod: "Tunai",
        paymentDate: "2026-11-28",
        adminNotes: "Diterima saat check-in",
      }).success
    ).toBe(true);

    expect(
      adminPaymentManualRecordSchema.safeParse({
        bookingId: "bukan-uuid",
        paymentType: "dp",
        amount: -100,
        paymentMethod: "",
        paymentDate: "2026-02-30",
      }).success
    ).toBe(false);
  });
});
