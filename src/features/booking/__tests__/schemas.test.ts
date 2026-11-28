import { describe, expect, it } from "vitest";
import { guestBookingSchema } from "@/features/booking/schemas";

describe("guestBookingSchema", () => {
  const validPayload = {
    checkIn: "2026-12-05",
    checkOut: "2026-12-07",
    fullName: "Budi Santoso",
    whatsapp: "0812-3456-7890",
    email: "budi@example.com",
    guestCount: 6,
    specialRequests: "Perkiraan tiba pukul 15.00 WIB",
    agreePolicy: true,
    website: "",
  };

  it("menerima payload booking publik yang valid termasuk email kosong opsional", () => {
    const res1 = guestBookingSchema.safeParse(validPayload);
    expect(res1.success).toBe(true);

    const res2 = guestBookingSchema.safeParse({
      ...validPayload,
      whatsapp: "+62 812 3456 7890",
      email: "",
      specialRequests: "",
    });
    expect(res2.success).toBe(true);
  });

  it("menolak checkOut <= checkIn atau tanggal kalender tidak valid", () => {
    const sameDay = guestBookingSchema.safeParse({
      ...validPayload,
      checkOut: "2026-12-05",
    });
    expect(sameDay.success).toBe(false);

    const invalidDate = guestBookingSchema.safeParse({
      ...validPayload,
      checkIn: "2026-02-30",
      checkOut: "bukan-tanggal",
    });
    expect(invalidDate.success).toBe(false);
    if (!invalidDate.success) {
      const checkOutIssues = invalidDate.error.issues.filter(
        (issue) => issue.path[0] === "checkOut"
      );
      expect(checkOutIssues).toHaveLength(1);
      expect(checkOutIssues[0]?.message).toBe("Tanggal check-out tidak valid.");
    }
  });

  it("menolak nomor WhatsApp tidak valid, email tidak valid, catatan > 500 karakter, dan checkbox belum dicentang", () => {
    expect(
      guestBookingSchema.safeParse({ ...validPayload, whatsapp: "12345" })
        .success
    ).toBe(false);

    expect(
      guestBookingSchema.safeParse({ ...validPayload, email: "bukan-email" })
        .success
    ).toBe(false);

    expect(
      guestBookingSchema.safeParse({
        ...validPayload,
        specialRequests: "a".repeat(501),
      }).success
    ).toBe(false);

    expect(
      guestBookingSchema.safeParse({ ...validPayload, agreePolicy: false })
        .success
    ).toBe(false);
  });
});
