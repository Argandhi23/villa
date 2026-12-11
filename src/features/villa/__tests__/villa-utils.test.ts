import { describe, expect, it } from "vitest";
import { resolveFacilityIconKey } from "@/features/villa/facility-icon";
import type {
  PublicVillaFacility,
  PublicVillaGalleryItem,
} from "@/features/villa/types";
import {
  buildActiveGalleryCategories,
  buildGeneralInquiryWhatsAppUrl,
  buildInstagramUrl,
  buildQuickAvailabilityHref,
  extractShortLocation,
  filterGalleryPhotos,
  formatWeekdayScheduleNote,
  formatWeekendScheduleNote,
  getFeaturedFacilities,
  getGalleryCategoryLabel,
  getIndonesianTimeZoneAbbr,
  getStartingNightlyPrice,
  getTodayIsoInTimeZone,
  isLocalVillaGalleryPath,
  parseGalleryCategoryParam,
  pickDiverseRoomHighlightPhotos,
  resolveHeroAndPreviewPhotos,
  resolveVillaGalleryPublicUrl,
  safeAddDaysIso,
  sanitizeExternalUrl,
  splitPolicyItems,
  splitTextBlocks,
} from "@/features/villa/villa-utils";

function makePhoto(
  overrides: Partial<PublicVillaGalleryItem> & { id: string }
): PublicVillaGalleryItem {
  return {
    storage_path: `photos/${overrides.id}.jpg`,
    public_url: `https://example.supabase.co/storage/v1/object/public/villa-gallery/photos/${overrides.id}.jpg`,
    category: "bedroom",
    caption: null,
    alt_text: `Foto ${overrides.id}`,
    is_cover: false,
    sort_order: 0,
    room_id: null,
    ...overrides,
  };
}

function makeFacility(
  overrides: Partial<PublicVillaFacility> & { id: string; name: string }
): PublicVillaFacility {
  return {
    description: null,
    icon_name: "check",
    is_featured: false,
    sort_order: 0,
    ...overrides,
  };
}

describe("villa gallery category utilities", () => {
  it("mengembalikan tab kosong saat galeri belum memiliki foto", () => {
    expect(buildActiveGalleryCategories([])).toEqual([]);
  });

  it("menyembunyikan kategori tanpa foto dan memetakan 'other' menjadi 'Lainnya'", () => {
    const photos: PublicVillaGalleryItem[] = [
      makePhoto({ id: "1", category: "other" }),
      makePhoto({ id: "2", category: "bedroom" }),
      makePhoto({ id: "3", category: "bedroom" }),
      makePhoto({ id: "4", category: "exterior" }),
    ];

    const tabs = buildActiveGalleryCategories(photos);
    expect(tabs).toEqual([
      { value: "all", label: "Semua", count: 4 },
      { value: "bedroom", label: "Kamar Tidur", count: 2 },
      { value: "exterior", label: "Taman & Eksterior", count: 1 },
      { value: "other", label: "Lainnya", count: 1 },
    ]);

    expect(tabs.some((tab) => tab.value === "pool")).toBe(false);
    expect(tabs.some((tab) => tab.value === "kitchen")).toBe(false);
    expect(getGalleryCategoryLabel("other")).toBe("Lainnya");
  });

  it("memfilter foto berdasarkan kategori aktif", () => {
    const photos: PublicVillaGalleryItem[] = [
      makePhoto({ id: "1", category: "living_room" }),
      makePhoto({ id: "2", category: "other" }),
    ];

    expect(filterGalleryPhotos(photos, "all")).toHaveLength(2);
    expect(filterGalleryPhotos(photos, "other").map((p) => p.id)).toEqual([
      "2",
    ]);
    expect(filterGalleryPhotos(photos, "pool")).toEqual([]);
  });

  it("memprioritaskan foto is_cover untuk hero dan pratinjau galeri tanpa duplikasi", () => {
    const photos: PublicVillaGalleryItem[] = [
      makePhoto({ id: "a", sort_order: 1 }),
      makePhoto({ id: "b", sort_order: 2, is_cover: true }),
      makePhoto({ id: "c", sort_order: 3 }),
      makePhoto({ id: "d", sort_order: 4 }),
      makePhoto({ id: "e", sort_order: 5 }),
      makePhoto({ id: "f", sort_order: 6 }),
    ];

    const result = resolveHeroAndPreviewPhotos(photos, 5);
    expect(result.coverPhoto?.id).toBe("b");
    expect(result.previewPhotos.map((p) => p.id)).toEqual([
      "b",
      "a",
      "c",
      "d",
      "e",
    ]);
    expect(result.remainingCount).toBe(1);
  });

  it("mengembalikan cover null dan pratinjau kosong bila tidak ada foto", () => {
    expect(resolveHeroAndPreviewPhotos([])).toEqual({
      coverPhoto: null,
      previewPhotos: [],
      remainingCount: 0,
    });
  });

  it("menyelesaikan path lokal aman dan path Supabase Storage tanpa traversal", () => {
    const fakeStorage = (path: string) =>
      `https://example.supabase.co/storage/v1/object/public/villa-gallery/${path}`;

    expect(isLocalVillaGalleryPath("/images/villa/01-exterior-facade.jpg")).toBe(
      true
    );
    expect(isLocalVillaGalleryPath("/images/../etc/passwd")).toBe(false);
    expect(isLocalVillaGalleryPath("//evil.example/a.jpg")).toBe(false);
    expect(isLocalVillaGalleryPath("villa/01-exterior-facade.jpg")).toBe(false);

    expect(
      resolveVillaGalleryPublicUrl(
        "/images/villa/01-exterior-facade.jpg",
        fakeStorage
      )
    ).toBe("/images/villa/01-exterior-facade.jpg");
    expect(
      resolveVillaGalleryPublicUrl("villa/01-exterior-facade.jpg", fakeStorage)
    ).toBe(
      "https://example.supabase.co/storage/v1/object/public/villa-gallery/villa/01-exterior-facade.jpg"
    );
    expect(resolveVillaGalleryPublicUrl("   ", fakeStorage)).toBeNull();
  });

  it("memvalidasi parameter kategori galeri dan memprioritaskan variasi kategori di sorotan ruangan", () => {
    expect(parseGalleryCategoryParam("pool")).toBe("pool");
    expect(parseGalleryCategoryParam("BEDROOM")).toBe("bedroom");
    expect(parseGalleryCategoryParam("invalid-cat")).toBe("all");
    expect(parseGalleryCategoryParam(null)).toBe("all");

    const photos: PublicVillaGalleryItem[] = [
      makePhoto({ id: "cover", category: "exterior", is_cover: true }),
      makePhoto({ id: "pool", category: "pool" }),
      makePhoto({ id: "bed1", category: "bedroom" }),
      makePhoto({ id: "bed2", category: "bedroom" }),
      makePhoto({ id: "kitchen", category: "kitchen" }),
      makePhoto({ id: "bath", category: "bathroom" }),
    ];

    const highlighted = pickDiverseRoomHighlightPhotos(photos, 4);
    expect(highlighted.map((p) => p.id)).toEqual([
      "pool",
      "bed1",
      "kitchen",
      "bath",
    ]);
  });
});

describe("villa facilities & pricing helpers", () => {
  it("memprioritaskan fasilitas unggulan (is_featured) hingga batas maksimum", () => {
    const facilities: PublicVillaFacility[] = [
      makeFacility({ id: "1", name: "Kolam", is_featured: true }),
      makeFacility({ id: "2", name: "Parkir", is_featured: false }),
      makeFacility({ id: "3", name: "Wi-Fi", is_featured: true }),
    ];

    expect(getFeaturedFacilities(facilities, 6).map((f) => f.id)).toEqual([
      "1",
      "3",
    ]);
  });

  it("tidak mengarang fasilitas bila daftar dari database kosong", () => {
    expect(getFeaturedFacilities([], 6)).toEqual([]);
  });

  it("jatuh balik ke daftar aktif dari DB jika tidak ada yang ditandai unggulan", () => {
    const facilities: PublicVillaFacility[] = [
      makeFacility({ id: "1", name: "Parkir", is_featured: false }),
      makeFacility({ id: "2", name: "Water Heater", is_featured: false }),
    ];

    expect(getFeaturedFacilities(facilities, 6).map((f) => f.id)).toEqual([
      "1",
      "2",
    ]);
  });

  it("menghitung tarif mulai dari nilai terendah antara weekday dan weekend", () => {
    expect(
      getStartingNightlyPrice({
        weekday_price: 1750000,
        weekend_price: 2250000,
      })
    ).toBe(1750000);
    expect(
      getStartingNightlyPrice({
        weekday_price: 2100000,
        weekend_price: 1900000,
      })
    ).toBe(1900000);
  });

  it("memetakan ikon fasilitas dikenal dan aman jatuh balik ke 'check'", () => {
    expect(resolveFacilityIconKey("waves")).toBe("waves");
    expect(resolveFacilityIconKey("  WAVES ")).toBe("waves");
    expect(resolveFacilityIconKey("air_vent")).toBe("wind");
    expect(resolveFacilityIconKey("unknown-icon-name")).toBe("check");
  });
});

describe("text, url, and quick availability helpers", () => {
  it("memecah paragraf dan membersihkan penomoran kebijakan", () => {
    expect(splitTextBlocks("Paragraf satu.\n\nParagraf dua.")).toEqual([
      "Paragraf satu.",
      "Paragraf dua.",
    ]);

    expect(
      splitPolicyItems(
        "1. Check-in mulai pukul 14:00 WIB.\n2) Kapasitas maksimal 10 tamu.\n- Dilarang merokok di kamar."
      )
    ).toEqual([
      "Check-in mulai pukul 14:00 WIB.",
      "Kapasitas maksimal 10 tamu.",
      "Dilarang merokok di kamar.",
    ]);
  });

  it("mengekstrak ringkasan lokasi dari alamat lengkap", () => {
    expect(
      extractShortLocation(
        "Jl. Raya Cisarua Asri No. 18, Cisarua, Kabupaten Bogor, Jawa Barat 16750"
      )
    ).toBe("Cisarua, Kabupaten Bogor");
    expect(extractShortLocation("Cisarua")).toBe("Cisarua");
    expect(extractShortLocation("   ")).toBe("");
  });

  it("menolak URL berbahaya dan memformat Instagram/WhatsApp dengan aman", () => {
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("https://maps.google.com/?q=Cisarua")).toBe(
      "https://maps.google.com/?q=Cisarua"
    );

    expect(buildInstagramUrl("@villa.id")).toBe("https://instagram.com/villa.id");
    expect(buildInstagramUrl("javascript:alert(1)")).toBeNull();

    const waUrl = buildGeneralInquiryWhatsAppUrl("6281234567890", "Villa");
    expect(waUrl).toContain("https://wa.me/6281234567890?text=");
    expect(buildGeneralInquiryWhatsAppUrl("invalid", "Villa")).toBeNull();
  });

  it("membangun URL Quick Availability Bar dan memvalidasi tanggal batas", () => {
    expect(
      buildQuickAvailabilityHref({
        checkIn: "2026-12-10",
        checkOut: "2026-12-12",
        guests: 4,
      })
    ).toEqual({
      ok: true,
      href: "/booking?checkIn=2026-12-10&checkOut=2026-12-12&guests=4",
    });

    expect(buildQuickAvailabilityHref({})).toEqual({
      ok: true,
      href: "/booking",
    });

    expect(
      buildQuickAvailabilityHref({
        checkIn: "2026-12-12",
        checkOut: "2026-12-12",
      }).ok
    ).toBe(false);

    expect(
      buildQuickAvailabilityHref({
        checkIn: "2026-12-12",
        checkOut: "2026-12-10",
      }).ok
    ).toBe(false);

    expect(
      buildQuickAvailabilityHref({
        checkOut: "2026-12-12",
      }).ok
    ).toBe(false);

    expect(
      buildQuickAvailabilityHref({
        checkIn: "2026-02-30",
        checkOut: "2026-03-02",
      })
    ).toMatchObject({ ok: false, invalidField: "checkIn" });

    // 5-digit year (bisa diketik di <input type="date"> Chromium) ditolak aman tanpa throw
    expect(
      buildQuickAvailabilityHref({
        checkIn: "20266-12-20",
        checkOut: "2026-12-22",
      })
    ).toMatchObject({ ok: false, invalidField: "checkIn" });

    // Tanggal lampau ditolak dengan field checkIn
    expect(
      buildQuickAvailabilityHref({
        checkIn: "2026-11-20",
        checkOut: "2026-11-22",
        todayIso: "2026-11-28",
      })
    ).toMatchObject({ ok: false, invalidField: "checkIn" });

    // Melebihi jendela 12 bulan & melebihi maxNightsOnline ditolak
    expect(
      buildQuickAvailabilityHref({
        checkIn: "2028-01-01",
        checkOut: "2028-01-03",
        todayIso: "2026-11-28",
        maxCheckInIso: "2027-11-28",
      })
    ).toMatchObject({ ok: false, invalidField: "checkIn" });

    expect(
      buildQuickAvailabilityHref({
        checkIn: "2026-12-01",
        checkOut: "2027-01-15",
        todayIso: "2026-11-28",
        maxNightsOnline: 30,
      })
    ).toMatchObject({ ok: false, invalidField: "checkOut" });
  });

  it("menangani safeAddDaysIso, zona waktu Indonesia, dan keterangan jadwal weekend ekstrem", () => {
    expect(safeAddDaysIso("2026-12-20", 1)).toBe("2026-12-21");
    expect(safeAddDaysIso("20266-12-20", 1)).toBeNull();
    expect(safeAddDaysIso("", 1)).toBeNull();

    expect(getIndonesianTimeZoneAbbr("Asia/Jakarta")).toBe("WIB");
    expect(getIndonesianTimeZoneAbbr("Asia/Makassar")).toBe("WITA");
    expect(getIndonesianTimeZoneAbbr("Asia/Jayapura")).toBe("WIT");
    expect(getIndonesianTimeZoneAbbr(null)).toBe("WIB");

    const sampleUtc = new Date("2026-11-28T16:30:00Z"); // 23:30 WIB, 00:30 (+1 hari) WITA
    expect(getTodayIsoInTimeZone("Asia/Jakarta", sampleUtc)).toBe("2026-11-28");
    expect(getTodayIsoInTimeZone("Asia/Makassar", sampleUtc)).toBe("2026-11-29");
    expect(getTodayIsoInTimeZone("Invalid/Zone", sampleUtc)).toBe("2026-11-28");

    expect(formatWeekdayScheduleNote([5, 6])).toBe("Malam selain Jumat & Sabtu");
    expect(formatWeekendScheduleNote([5, 6])).toBe("Malam Jumat & Sabtu");
    expect(formatWeekdayScheduleNote([])).toBe("Berlaku untuk seluruh malam");
    expect(formatWeekendScheduleNote([])).toBe("Belum ada malam akhir pekan aktif");
    expect(formatWeekdayScheduleNote([0, 1, 2, 3, 4, 5, 6])).toBe(
      "Seluruh malam menggunakan tarif akhir pekan"
    );
    expect(formatWeekendScheduleNote([0, 1, 2, 3, 4, 5, 6])).toBe(
      "Berlaku setiap malam"
    );
  });
});
