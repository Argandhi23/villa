import { describe, expect, it } from "vitest";
import { mapAdminBookingRpcError } from "@/features/booking/admin-rpc-errors";

describe("mapAdminBookingRpcError", () => {
  it("memetakan pesan P0001 berprefiks kode domain secara akurat", () => {
    const conflict = mapAdminBookingRpcError({
      code: "P0001",
      message:
        "DATE_CONFLICT: Jadwal baru bertabrakan dengan pemesanan aktif lain.",
    });
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) {
      expect(conflict.code).toBe("DATE_CONFLICT");
      expect(conflict.message).toContain("bertabrakan");
    }

    const validation = mapAdminBookingRpcError({
      code: "P0001",
      message:
        "VALIDATION_ERROR: Diskon saat ini melebihi subtotal jadwal baru.",
    });
    expect(validation.ok).toBe(false);
    if (!validation.ok) {
      expect(validation.code).toBe("VALIDATION_ERROR");
      expect(validation.message).toContain("Diskon");
    }
  });

  it("memetakan pelanggaran GiST (23P01), RLS (42501), dan CHECK constraint (23514)", () => {
    const gist = mapAdminBookingRpcError({
      code: "23P01",
      message: 'conflicting key value violates exclusion constraint "bookings_no_overlap"',
    });
    expect(gist.ok).toBe(false);
    if (!gist.ok) {
      expect(gist.code).toBe("DATE_CONFLICT");
    }

    const rls = mapAdminBookingRpcError({
      code: "42501",
      message: "new row violates row-level security policy",
    });
    expect(rls.ok).toBe(false);
    if (!rls.ok) {
      expect(rls.code).toBe("UNAUTHORIZED");
    }

    const check = mapAdminBookingRpcError({
      code: "23514",
      message: "violates check constraint bookings_discount_amount_check",
    });
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.code).toBe("VALIDATION_ERROR");
    }
  });

  it("tidak membocorkan pesan error mentah PostgreSQL pada error tak dikenal", () => {
    const unknown = mapAdminBookingRpcError({
      code: "XX000",
      message: "internal postgres stack trace detail",
    });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.code).toBe("INTERNAL_ERROR");
      expect(unknown.message).not.toContain("stack trace");
    }
  });
});
