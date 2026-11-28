import { describe, expect, it } from "vitest";
import { mapCreateGuestBookingRpcError } from "@/features/booking/rpc-errors";

describe("mapCreateGuestBookingRpcError", () => {
  it("memetakan DATE_CONFLICT dari P0001 dan constraint GiST 23P01 dengan pesan Bahasa Indonesia ramah", () => {
    const fromP0001 = mapCreateGuestBookingRpcError({
      code: "P0001",
      message:
        "DATE_CONFLICT: Maaf, tanggal yang Anda pilih baru saja dipesan tamu lain. Silakan pilih tanggal lain.",
    });
    expect(fromP0001).toEqual({
      ok: false,
      code: "DATE_CONFLICT",
      message:
        "Maaf, tanggal yang Anda pilih baru saja dipesan tamu lain. Silakan pilih tanggal lain.",
    });

    const fromGist = mapCreateGuestBookingRpcError({
      code: "23P01",
      message:
        'conflicting key value violates exclusion constraint "bookings_no_overlap"',
    });
    expect(fromGist.ok).toBe(false);
    if (!fromGist.ok) {
      expect(fromGist.code).toBe("DATE_CONFLICT");
      expect(fromGist.message).not.toContain("bookings_no_overlap");
    }
  });

  it("memetakan ACTIVE_HOLD_EXISTS dan RATE_LIMITED secara akurat", () => {
    const holdErr = mapCreateGuestBookingRpcError({
      code: "P0001",
      message:
        "ACTIVE_HOLD_EXISTS: Nomor WhatsApp ini masih memiliki pesanan yang menunggu pembayaran.",
    });
    expect(holdErr).toEqual({
      ok: false,
      code: "ACTIVE_HOLD_EXISTS",
      message:
        "Nomor WhatsApp ini masih memiliki pesanan yang menunggu pembayaran.",
    });

    const rateErr = mapCreateGuestBookingRpcError({
      code: "P0001",
      message:
        "RATE_LIMITED: Terlalu banyak percobaan pemesanan. Silakan coba lagi dalam 15 menit.",
    });
    expect(rateErr).toEqual({
      ok: false,
      code: "RATE_LIMITED",
      message:
        "Terlalu banyak percobaan pemesanan. Silakan coba lagi dalam 15 menit.",
    });
  });

  it("menyembunyikan error teknis tak terduga menjadi pesan INTERNAL_ERROR ramah", () => {
    const unknown = mapCreateGuestBookingRpcError({
      code: "XX000",
      message: 'relation "public.bookings" failed unexpectedly',
    });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.code).toBe("INTERNAL_ERROR");
      expect(unknown.message).not.toContain("public.bookings");
    }
  });
});
