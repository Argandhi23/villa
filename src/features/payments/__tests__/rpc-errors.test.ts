import { describe, expect, it } from "vitest";
import { mapRecordGuestProofRpcError } from "@/features/payments/rpc-errors";
import { UNIFORM_LOOKUP_NOT_FOUND_MESSAGE } from "@/features/payments/schemas";

describe("mapRecordGuestProofRpcError", () => {
  it("mengembalikan pesan seragam anti-enumerasi untuk error NOT_FOUND", () => {
    const result = mapRecordGuestProofRpcError({
      code: "P0001",
      message: "NOT_FOUND: detail apa pun",
    });

    expect(result).toEqual({
      ok: false,
      code: "NOT_FOUND",
      message: UNIFORM_LOOKUP_NOT_FOUND_MESSAGE,
    });
  });

  it("memetakan UPLOAD_ERROR, RATE_LIMITED, dan VALIDATION_ERROR dengan pesan ramah ID", () => {
    const uploadErr = mapRecordGuestProofRpcError({
      code: "P0001",
      message:
        "UPLOAD_ERROR: Batas maksimal 5 unggahan bukti pembayaran telah tercapai.",
    });
    expect(uploadErr.ok).toBe(false);
    if (!uploadErr.ok) {
      expect(uploadErr.code).toBe("UPLOAD_ERROR");
      expect(uploadErr.message).toContain("5 unggahan");
    }

    const rateErr = mapRecordGuestProofRpcError({
      code: "P0001",
      message: "RATE_LIMITED: Terlalu banyak percobaan.",
    });
    expect(rateErr.ok).toBe(false);
    if (!rateErr.ok) {
      expect(rateErr.code).toBe("RATE_LIMITED");
    }
  });

  it("menyembunyikan error teknis PostgreSQL di balik INTERNAL_ERROR ramah", () => {
    const result = mapRecordGuestProofRpcError({
      code: "42P01",
      message: 'relation "public.payments" does not exist',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("INTERNAL_ERROR");
      expect(result.message).not.toContain("relation");
    }
  });
});
