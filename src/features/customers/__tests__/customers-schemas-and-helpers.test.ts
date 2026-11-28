import { describe, expect, it } from "vitest";
import {
  buildAdminCustomerChatUrl,
  buildCustomerSearchOrClauses,
  calculateVerifiedCustomerSpend,
  sanitizeCustomerSearchTerm,
} from "@/features/customers/helpers";
import { adminUpdateCustomerSchema } from "@/features/customers/schemas";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("Customer Zod schema", () => {
  it("memvalidasi pembaruan data pelanggan lengkap maupun dengan kolom opsional kosong", () => {
    expect(
      adminUpdateCustomerSchema.safeParse({
        customerId: VALID_UUID,
        fullName: "Dewi Lestari",
        email: "dewi@contoh.id",
        address: "Jl. Kaliurang KM 9, Sleman",
        internalNotes: "Tamu langganan, menyukai extra bantal.",
      }).success
    ).toBe(true);

    expect(
      adminUpdateCustomerSchema.safeParse({
        customerId: VALID_UUID,
        fullName: "Dewi Lestari",
        email: "",
        address: "",
        internalNotes: "",
      }).success
    ).toBe(true);
  });

  it("menolak nama terlalu singkat, email tidak valid, atau UUID tidak sah", () => {
    expect(
      adminUpdateCustomerSchema.safeParse({
        customerId: VALID_UUID,
        fullName: "A",
      }).success
    ).toBe(false);

    expect(
      adminUpdateCustomerSchema.safeParse({
        customerId: VALID_UUID,
        fullName: "Dewi Lestari",
        email: "bukan-email",
      }).success
    ).toBe(false);

    expect(
      adminUpdateCustomerSchema.safeParse({
        customerId: "not-a-uuid",
        fullName: "Dewi Lestari",
      }).success
    ).toBe(false);
  });
});

describe("Customer search sanitization & 08 -> 628 lookup", () => {
  it("membersihkan karakter kontrol filter PostgREST secara aman", () => {
    expect(sanitizeCustomerSearchTerm("Budi,whatsapp_number.eq.62812()")).toBe(
      "Budi whatsapp_number.eq.62812"
    );
    expect(sanitizeCustomerSearchTerm("  0812%*\\'\"345  ")).toBe("0812 345");
  });

  it("menambahkan klausa 628... saat admin mencari dengan awalan 08... atau +628...", () => {
    const fullLocal = buildCustomerSearchOrClauses("0812-3456-7890");
    expect(fullLocal).toContain("whatsapp_number.ilike.%6281234567890%");

    const partialLocal = buildCustomerSearchOrClauses("0812");
    expect(partialLocal).toContain("whatsapp_number.ilike.%62812%");

    const intlWithZero = buildCustomerSearchOrClauses("+62 0813");
    expect(intlWithZero).toContain("whatsapp_number.ilike.%62813%");

    expect(buildCustomerSearchOrClauses("   ")).toEqual([]);
  });
});

describe("calculateVerifiedCustomerSpend", () => {
  it("menghitung total kas terverifikasi bersih (inflow dikurangi refund) dan mengabaikan pending/rejected", () => {
    const spend = calculateVerifiedCustomerSpend([
      { payment_type: "dp", status: "verified", amount: 1500000 },
      { payment_type: "pelunasan", status: "verified", amount: 2000000 },
      { payment_type: "tambahan", status: "verified", amount: 250000 },
      { payment_type: "refund", status: "verified", amount: 500000 },
      { payment_type: "dp", status: "pending_verification", amount: 1000000 },
      { payment_type: "pelunasan", status: "rejected", amount: 750000 },
    ]);

    expect(spend).toBe(3250000);
  });

  it("mengembalikan 0 ketika tidak ada pembayaran terverifikasi", () => {
    expect(calculateVerifiedCustomerSpend([])).toBe(0);
    expect(
      calculateVerifiedCustomerSpend([
        { payment_type: "dp", status: "pending_verification", amount: 900000 },
      ])
    ).toBe(0);
  });
});

describe("buildAdminCustomerChatUrl", () => {
  it("membangun tautan wa.me berbahasa Indonesia untuk nomor valid dan null untuk nomor tidak valid", () => {
    const url = buildAdminCustomerChatUrl({
      whatsappNumber: "6281234567890",
      customerName: "Budi Santoso",
      villaName: "Villa Pondok Rummi",
    });

    expect(url).not.toBeNull();
    expect(url).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
    expect(decodeURIComponent(url ?? "")).toContain("Budi Santoso");
    expect(decodeURIComponent(url ?? "")).toContain("Villa Pondok Rummi");

    expect(
      buildAdminCustomerChatUrl({
        whatsappNumber: "invalid",
        customerName: "Budi",
      })
    ).toBeNull();
  });
});
