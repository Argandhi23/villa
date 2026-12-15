import { describe, expect, it } from "vitest";
import {
  adminFacilityCreateSchema,
  adminFacilityUpdateSchema,
  adminGalleryUpdateMetaSchema,
  adminGalleryUploadFieldsSchema,
  adminRoomCreateSchema,
  adminVillaContactPaymentSchema,
  adminVillaIdentitySchema,
  adminVillaPricingPolicySchema,
  buildVillaGalleryStoragePath,
  computeReorderedSortUpdates,
  detectGalleryImageMimeFromMagicBytes,
  FACILITY_ICON_KEYS,
  FACILITY_ICON_OPTIONS,
  isValidInstagramInput,
  MAX_GALLERY_IMAGE_SIZE_BYTES,
  normalizeInstagramInput,
  normalizeWeekendNights,
  parseAdminSettingsTab,
  slugifyRoomName,
  validateGalleryImageFile,
} from "@/features/villa/admin-schemas";
import { resolveFacilityIconKey } from "@/features/villa/facility-icon";

const VALID_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);
const VALID_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
const TEXT_BYTES = new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0x3e]);

describe("admin villa settings schemas (Tab 1, 2, 5)", () => {
  it("memvalidasi Tab 1 Identitas & Deskripsi termasuk batas kapasitas & URL Maps aman", () => {
    const valid = adminVillaIdentitySchema.safeParse({
      name: "Villa",
      tagline: "Ketenangan tropis privat untuk keluarga.",
      shortDescription:
        "Satu unit villa utuh privat berkapasitas hingga 10 tamu di Cisarua.",
      fullDescription:
        "Villa menghadirkan ketenangan tropis dengan kolam renang privat.",
      address: "Jl. Raya Cisarua Asri No. 18, Cisarua, Kabupaten Bogor",
      mapsUrl: "https://maps.google.com/?q=Cisarua+Bogor",
      maxGuests: "10",
      bedrooms: "3",
      bathrooms: "3",
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.maxGuests).toBe(10);
      expect(valid.data.bedrooms).toBe(3);
      expect(valid.data.bathrooms).toBe(3);
    }

    // URL javascript: wajib ditolak
    const badMaps = adminVillaIdentitySchema.safeParse({
      name: "Villa",
      tagline: "Tagline valid",
      shortDescription: "Deskripsi singkat minimal sepuluh karakter.",
      fullDescription: "Deskripsi lengkap minimal sepuluh karakter.",
      address: "Jl. Cisarua No. 1",
      mapsUrl: "javascript:alert(1)",
      maxGuests: 10,
      bedrooms: 3,
      bathrooms: 3,
    });
    expect(badMaps.success).toBe(false);

    // maxGuests di luar 1..50 ditolak
    const overCapacity = adminVillaIdentitySchema.safeParse({
      name: "Villa",
      tagline: "Tagline valid",
      shortDescription: "Deskripsi singkat minimal sepuluh karakter.",
      fullDescription: "Deskripsi lengkap minimal sepuluh karakter.",
      address: "Jl. Cisarua No. 1",
      mapsUrl: "",
      maxGuests: 51,
      bedrooms: 3,
      bathrooms: 3,
    });
    expect(overCapacity.success).toBe(false);
  });

  it("memvalidasi Tab 2 Tarif & Kebijakan serta menormalisasi weekend_nights", () => {
    const valid = adminVillaPricingPolicySchema.safeParse({
      weekdayPrice: "1750000",
      weekendPrice: "2250000",
      weekendNights: [6, 5, 6],
      dpPercentage: "50",
      holdHours: "24",
      maxNightsOnline: "30",
      checkInTime: "14:00",
      checkOutTime: "12:00",
      bookingPolicy: "1. Check-in mulai pukul 14:00 WIB.",
      cancellationPolicy: "1. Reschedule maksimal H-7 sebelum check-in.",
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.weekendNights).toEqual([5, 6]);
      expect(valid.data.weekdayPrice).toBe(1750000);
      expect(valid.data.dpPercentage).toBe(50);
    }

    // DP < 10% atau jam tidak valid ditolak
    expect(
      adminVillaPricingPolicySchema.safeParse({
        weekdayPrice: 1750000,
        weekendPrice: 2250000,
        weekendNights: [5, 6],
        dpPercentage: 5,
        holdHours: 24,
        maxNightsOnline: 30,
        checkInTime: "25:00",
        checkOutTime: "12:00",
        bookingPolicy: "Kebijakan pemesanan valid.",
        cancellationPolicy: "Kebijakan pembatalan valid.",
      }).success
    ).toBe(false);

    expect(normalizeWeekendNights([6, 0, 5, 6, 9, -1])).toEqual([0, 5, 6]);
  });

  it("memvalidasi Tab 5 Rekening & Kontak termasuk WA, email, dan Instagram", () => {
    const valid = adminVillaContactPaymentSchema.safeParse({
      bankName: "BCA",
      bankAccountNumber: "1234 5678 90",
      bankAccountHolder: "Pengelola Villa",
      paymentNotes: "Sertakan kode booking.",
      whatsappNumber: "0812-3456-7890",
      contactEmail: "halo@villa.id",
      instagramHandle: "villa.id",
    });

    expect(valid.success).toBe(true);
    expect(normalizeInstagramInput("villa.id")).toBe("@villa.id");
    expect(normalizeInstagramInput("@@villa.privat")).toBe("@villa.privat");
    expect(normalizeInstagramInput("https://instagram.com/villa.id")).toBe(
      "https://instagram.com/villa.id"
    );
    expect(isValidInstagramInput("javascript:alert(1)")).toBe(false);

    // WA tidak valid ditolak
    expect(
      adminVillaContactPaymentSchema.safeParse({
        bankName: "BCA",
        bankAccountNumber: "1234567890",
        bankAccountHolder: "Pengelola",
        whatsappNumber: "12345",
        contactEmail: "",
        instagramHandle: "",
      }).success
    ).toBe(false);
  });
});

describe("admin facility schemas & icon catalog (Tab 3)", () => {
  it("memastikan seluruh opsi ikon cocok dengan FacilityIcon tanpa fallback tak terduga", () => {
    expect(FACILITY_ICON_OPTIONS).toHaveLength(FACILITY_ICON_KEYS.length);
    for (const option of FACILITY_ICON_OPTIONS) {
      expect(resolveFacilityIconKey(option.key)).toBe(option.key);
    }
  });

  it("memvalidasi pembuatan dan pembaruan fasilitas", () => {
    const created = adminFacilityCreateSchema.safeParse({
      name: "Kolam Renang Privat",
      iconName: "waves",
      description: "Kolam renang bersih menghadap taman.",
      isFeatured: true,
      isActive: true,
      sortOrder: "1",
    });
    expect(created.success).toBe(true);

    const invalidIcon = adminFacilityCreateSchema.safeParse({
      name: "Fasilitas Baru",
      iconName: "non-existent-icon",
      sortOrder: 1,
    });
    expect(invalidIcon.success).toBe(false);

    const updated = adminFacilityUpdateSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      name: "Wi-Fi Cepat",
      iconName: "wifi",
      description: "",
      isFeatured: false,
      isActive: true,
      sortOrder: 5,
    });
    expect(updated.success).toBe(true);
  });
});

describe("gallery image validation & metadata helpers (Tab 4)", () => {
  it("mendeteksi magic bytes JPEG, PNG, dan WEBP secara akurat dan menolak PDF/SVG", () => {
    expect(detectGalleryImageMimeFromMagicBytes(VALID_JPEG_BYTES)).toBe(
      "image/jpeg"
    );
    expect(detectGalleryImageMimeFromMagicBytes(VALID_PNG_BYTES)).toBe(
      "image/png"
    );
    expect(detectGalleryImageMimeFromMagicBytes(VALID_WEBP_BYTES)).toBe(
      "image/webp"
    );
    expect(detectGalleryImageMimeFromMagicBytes(PDF_BYTES)).toBeNull();
    expect(detectGalleryImageMimeFromMagicBytes(TEXT_BYTES)).toBeNull();
    expect(detectGalleryImageMimeFromMagicBytes(new Uint8Array())).toBeNull();
  });

  it("menerima file JPG, PNG, WEBP asli dan menolak file palsu, kosong, atau > 5 MB", () => {
    expect(
      validateGalleryImageFile({
        fileName: "kolam-renang.jpeg",
        mimeType: "image/jpeg",
        size: VALID_JPEG_BYTES.length,
        bytes: VALID_JPEG_BYTES,
      })
    ).toEqual({
      ok: true,
      mimeType: "image/jpeg",
      extension: "jpg",
    });

    expect(
      validateGalleryImageFile({
        fileName: "taman.png",
        mimeType: "image/png",
        size: VALID_PNG_BYTES.length,
        bytes: VALID_PNG_BYTES,
      })
    ).toEqual({
      ok: true,
      mimeType: "image/png",
      extension: "png",
    });

    expect(
      validateGalleryImageFile({
        fileName: "kamar.webp",
        mimeType: "image/webp",
        size: VALID_WEBP_BYTES.length,
        bytes: VALID_WEBP_BYTES,
      })
    ).toEqual({
      ok: true,
      mimeType: "image/webp",
      extension: "webp",
    });

    // PDF yang dinamai .jpg wajib ditolak
    expect(
      validateGalleryImageFile({
        fileName: "palsu.jpg",
        mimeType: "image/jpeg",
        size: PDF_BYTES.length,
        bytes: PDF_BYTES,
      }).ok
    ).toBe(false);

    // PNG dengan ekstensi .jpg wajib ditolak (mismatch ekstensi/MIME)
    expect(
      validateGalleryImageFile({
        fileName: "salah-ekstensi.jpg",
        mimeType: "image/png",
        size: VALID_PNG_BYTES.length,
        bytes: VALID_PNG_BYTES,
      }).ok
    ).toBe(false);

    // File kosong ditolak
    expect(
      validateGalleryImageFile({
        fileName: "kosong.jpg",
        mimeType: "image/jpeg",
        size: 0,
        bytes: new Uint8Array(),
      }).ok
    ).toBe(false);

    // File melebihi 5 MB ditolak
    expect(
      validateGalleryImageFile({
        fileName: "besar.jpg",
        mimeType: "image/jpeg",
        size: MAX_GALLERY_IMAGE_SIZE_BYTES + 1,
        bytes: VALID_JPEG_BYTES,
      }).ok
    ).toBe(false);
  });

  it("membangun storage path unik dan memvalidasi metadata galeri", () => {
    expect(
      buildVillaGalleryStoragePath("webp", 1732790000000, "abc-123")
    ).toBe("gallery/1732790000000-abc-123.webp");

    expect(
      adminGalleryUploadFieldsSchema.safeParse({
        category: "pool",
        altText: "Kolam renang privat Villa",
        caption: "Area kolam renang pagi hari",
        isCover: true,
      }).success
    ).toBe(true);

    expect(
      adminGalleryUpdateMetaSchema.safeParse({
        photoId: "550e8400-e29b-41d4-a716-446655440000",
        category: "bedroom",
        altText: "Kamar tidur utama",
        caption: "",
      }).success
    ).toBe(true);
  });

  it("menghitung pembaruan urutan sort_order secara deterministik termasuk saat sort_order duplikat", () => {
    const duplicateOrder = [
      { id: "a", sort_order: 0 },
      { id: "b", sort_order: 0 },
      { id: "c", sort_order: 0 },
    ];

    expect(computeReorderedSortUpdates(duplicateOrder, "b", "up")).toEqual([
      { id: "b", sort_order: 1 },
      { id: "a", sort_order: 2 },
      { id: "c", sort_order: 3 },
    ]);

    expect(computeReorderedSortUpdates(duplicateOrder, "a", "up")).toEqual([]);
    expect(computeReorderedSortUpdates(duplicateOrder, "c", "down")).toEqual(
      []
    );

    const sequential = [
      { id: "a", sort_order: 1 },
      { id: "b", sort_order: 2 },
      { id: "c", sort_order: 3 },
    ];
    expect(computeReorderedSortUpdates(sequential, "b", "down")).toEqual([
      { id: "c", sort_order: 2 },
      { id: "b", sort_order: 3 },
    ]);
  });

  it("mem-parse query tab pengaturan dengan aman", () => {
    expect(parseAdminSettingsTab("kamar")).toBe("kamar");
    expect(parseAdminSettingsTab("galeri")).toBe("galeri");
    expect(parseAdminSettingsTab(["tarif", "kontak"])).toBe("tarif");
    expect(parseAdminSettingsTab("tidak-ada")).toBe("identitas");
    expect(parseAdminSettingsTab(undefined)).toBe("identitas");
  });

  it("memvalidasi pembuatan tipe kamar dan menghasilkan slug yang bersih", () => {
    expect(slugifyRoomName("Kamar Premier View")).toBe("kamar-premier-view");
    expect(slugifyRoomName("Kamar Suite & Balkon #1")).toBe("kamar-suite-balkon-1");

    const valid = adminRoomCreateSchema.safeParse({
      name: "Kamar Premier View",
      slug: "kamar-premier-view",
      shortDescription: "Kamar terbaik dengan balkon langsung menghadap Telaga Sarangan.",
      description:
        "Kamar Premier View dilengkapi kasur quilted putih, TV layar lebar, dan balkon panorama Telaga Sarangan.",
      weekdayPrice: 350000,
      weekendPrice: 350000,
      maxGuests: 2,
      bedType: "Queen Bed Quilted",
      highlights: ["Balkon View Telaga", "Meja Rias LED"],
      sortOrder: 6,
      isActive: true,
    });
    expect(valid.success).toBe(true);

    const invalidSlug = adminRoomCreateSchema.safeParse({
      name: "Kamar Baru",
      slug: "Kamar Tidak Valid!",
      shortDescription: "Ringkasan kamar baru.",
      description: "Deskripsi lengkap kamar baru minimal 10 karakter.",
      weekdayPrice: 200000,
      weekendPrice: 200000,
      maxGuests: 2,
      bedType: "Double Bed",
      sortOrder: 1,
    });
    expect(invalidSlug.success).toBe(false);
  });
});
