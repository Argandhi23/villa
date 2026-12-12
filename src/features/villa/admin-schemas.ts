import { z } from "zod";
import type {
  AdminSettingsTab,
  FacilityIconOption,
  WeekdayOption,
} from "@/features/villa/admin-types";
import type { FacilityIconKey } from "@/features/villa/facility-icon";
import { normalizeIndonesianPhone } from "@/lib/phone";

export const VILLA_GALLERY_BUCKET = "villa-gallery" as const;
export const MAX_GALLERY_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB (aman dalam bodySizeLimit 7 MB & batas bucket 10 MB)

export type AllowedGalleryImageMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp";

export type AllowedGalleryImageExtension = "jpg" | "png" | "webp";

const GALLERY_MIME_TO_ALLOWED_EXTENSIONS: Record<
  AllowedGalleryImageMime,
  readonly string[]
> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
};

const GALLERY_MIME_TO_CANONICAL_EXTENSION: Record<
  AllowedGalleryImageMime,
  AllowedGalleryImageExtension
> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const GALLERY_CATEGORY_VALUES = [
  "exterior",
  "living_room",
  "bedroom",
  "pool",
  "kitchen",
  "bathroom",
  "other",
] as const;

export const ADMIN_SETTINGS_TABS: readonly AdminSettingsTab[] = [
  "identitas",
  "kamar",
  "tarif",
  "fasilitas",
  "galeri",
  "kontak",
] as const;

export function parseAdminSettingsTab(
  raw: string | string[] | undefined
): AdminSettingsTab {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = value?.trim().toLowerCase() ?? "";
  return ADMIN_SETTINGS_TABS.includes(trimmed as AdminSettingsTab)
    ? (trimmed as AdminSettingsTab)
    : "identitas";
}

export const WEEKDAY_OPTIONS: readonly WeekdayOption[] = [
  { dayIndex: 0, shortLabel: "Min", fullLabel: "Minggu" },
  { dayIndex: 1, shortLabel: "Sen", fullLabel: "Senin" },
  { dayIndex: 2, shortLabel: "Sel", fullLabel: "Selasa" },
  { dayIndex: 3, shortLabel: "Rab", fullLabel: "Rabu" },
  { dayIndex: 4, shortLabel: "Kam", fullLabel: "Kamis" },
  { dayIndex: 5, shortLabel: "Jum", fullLabel: "Jumat" },
  { dayIndex: 6, shortLabel: "Sab", fullLabel: "Sabtu" },
] as const;

export const FACILITY_ICON_KEYS = [
  "waves",
  "bed-double",
  "sofa",
  "utensils-crossed",
  "utensils",
  "wifi",
  "flame",
  "car",
  "bath",
  "shower-head",
  "wind",
  "tv",
  "trees",
  "coffee",
  "sun",
  "shield-check",
  "refrigerator",
  "circle-parking",
  "mountain",
  "music",
  "dumbbell",
  "baby",
  "paw-print",
  "lock",
  "key-round",
  "home",
  "sparkles",
  "check",
] as const satisfies readonly FacilityIconKey[];

export const FACILITY_ICON_OPTIONS: readonly FacilityIconOption[] = [
  { key: "waves", label: "Kolam Renang" },
  { key: "bed-double", label: "Kamar Tidur" },
  { key: "sofa", label: "Ruang Keluarga" },
  { key: "utensils-crossed", label: "Dapur & Makan" },
  { key: "utensils", label: "Peralatan Makan" },
  { key: "wifi", label: "Wi-Fi" },
  { key: "flame", label: "Area BBQ" },
  { key: "car", label: "Parkir Mobil" },
  { key: "circle-parking", label: "Area Parkir" },
  { key: "bath", label: "Kamar Mandi / Bath" },
  { key: "shower-head", label: "Water Heater / Shower" },
  { key: "wind", label: "Pendingin Ruangan (AC)" },
  { key: "tv", label: "Televisi Pintar" },
  { key: "trees", label: "Taman & Pepohonan" },
  { key: "mountain", label: "Pemandangan Alam" },
  { key: "sun", label: "Teras / Area Santai" },
  { key: "coffee", label: "Kopi & Teh" },
  { key: "refrigerator", label: "Kulkas" },
  { key: "music", label: "Audio / Hiburan" },
  { key: "dumbbell", label: "Olahraga" },
  { key: "baby", label: "Ramah Keluarga / Anak" },
  { key: "paw-print", label: "Hewan Peliharaan" },
  { key: "shield-check", label: "Keamanan 24 Jam" },
  { key: "lock", label: "Privasi Terjaga" },
  { key: "key-round", label: "Akses Mandiri" },
  { key: "home", label: "Unit Villa Utuh" },
  { key: "sparkles", label: "Interior & Meja Rias" },
  { key: "check", label: "Fasilitas Umum" },
] as const;

const emailValidator = z.email();
const time24hPattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidHttpOrHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isValidInstagramInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) {
    return true;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return isValidHttpOrHttpsUrl(trimmed);
  }

  const cleaned = trimmed.replace(/^@+/, "").trim();
  return /^[a-zA-Z0-9._]{1,30}$/.test(cleaned);
}

export function normalizeInstagramInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return isValidHttpOrHttpsUrl(trimmed) ? trimmed : null;
  }

  const cleaned = trimmed.replace(/^@+/, "").trim();
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(cleaned)) {
    return null;
  }

  return `@${cleaned}`;
}

export function normalizeWeekendNights(days: readonly number[]): number[] {
  return Array.from(
    new Set(days.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))
  ).sort((a, b) => a - b);
}

// ============================================================================
// Tab 1: Identitas & Deskripsi
// ============================================================================

export const adminVillaIdentitySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama villa wajib diisi minimal 2 karakter.")
    .max(120, "Nama villa maksimal 120 karakter."),
  tagline: z
    .string()
    .trim()
    .min(2, "Tagline singkat wajib diisi minimal 2 karakter.")
    .max(200, "Tagline singkat maksimal 200 karakter."),
  shortDescription: z
    .string()
    .trim()
    .min(10, "Deskripsi singkat wajib diisi minimal 10 karakter.")
    .max(400, "Deskripsi singkat maksimal 400 karakter."),
  fullDescription: z
    .string()
    .trim()
    .min(10, "Deskripsi lengkap wajib diisi minimal 10 karakter.")
    .max(5000, "Deskripsi lengkap maksimal 5000 karakter."),
  address: z
    .string()
    .trim()
    .min(5, "Alamat lengkap villa wajib diisi minimal 5 karakter.")
    .max(400, "Alamat lengkap maksimal 400 karakter."),
  mapsUrl: z
    .string()
    .trim()
    .max(500, "Tautan Google Maps maksimal 500 karakter.")
    .refine(
      (value) => value === "" || isValidHttpOrHttpsUrl(value),
      "Tautan Google Maps harus berupa URL http:// atau https:// yang valid."
    )
    .optional()
    .default(""),
  maxGuests: z.coerce
    .number({ message: "Kapasitas tamu harus berupa angka." })
    .int("Kapasitas tamu harus berupa bilangan bulat.")
    .min(1, "Kapasitas tamu minimal 1 orang.")
    .max(50, "Kapasitas tamu maksimal 50 orang."),
  bedrooms: z.coerce
    .number({ message: "Jumlah kamar tidur harus berupa angka." })
    .int("Jumlah kamar tidur harus berupa bilangan bulat.")
    .min(1, "Jumlah kamar tidur minimal 1.")
    .max(30, "Jumlah kamar tidur maksimal 30."),
  bathrooms: z.coerce
    .number({ message: "Jumlah kamar mandi harus berupa angka." })
    .int("Jumlah kamar mandi harus berupa bilangan bulat.")
    .min(1, "Jumlah kamar mandi minimal 1.")
    .max(30, "Jumlah kamar mandi maksimal 30."),
});

export type AdminVillaIdentityInput = z.input<typeof adminVillaIdentitySchema>;

// ============================================================================
// Tab 1b: Tipe Kamar & Tarif (CRUD)
// ============================================================================

const roomSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyRoomName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

const roomBaseFields = {
  name: z
    .string()
    .trim()
    .min(2, "Nama tipe kamar wajib diisi minimal 2 karakter.")
    .max(100, "Nama tipe kamar maksimal 100 karakter."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug kamar wajib diisi minimal 2 karakter.")
    .max(80, "Slug kamar maksimal 80 karakter.")
    .regex(
      roomSlugPattern,
      "Slug kamar hanya boleh berisi huruf kecil, angka, dan tanda hubung (contoh: kamar-standard)."
    ),
  shortDescription: z
    .string()
    .trim()
    .min(5, "Ringkasan kamar wajib diisi minimal 5 karakter.")
    .max(280, "Ringkasan kamar maksimal 280 karakter."),
  description: z
    .string()
    .trim()
    .min(10, "Deskripsi lengkap kamar wajib diisi minimal 10 karakter.")
    .max(2000, "Deskripsi lengkap kamar maksimal 2000 karakter."),
  weekdayPrice: z.coerce
    .number({ message: "Tarif hari biasa harus berupa angka." })
    .int("Tarif hari biasa harus berupa bilangan bulat Rupiah.")
    .min(0, "Tarif hari biasa tidak boleh negatif.")
    .max(1_000_000_000, "Tarif hari biasa melebihi batas wajar."),
  weekendPrice: z.coerce
    .number({ message: "Tarif akhir pekan harus berupa angka." })
    .int("Tarif akhir pekan harus berupa bilangan bulat Rupiah.")
    .min(0, "Tarif akhir pekan tidak boleh negatif.")
    .max(1_000_000_000, "Tarif akhir pekan melebihi batas wajar."),
  maxGuests: z.coerce
    .number({ message: "Kapasitas tamu harus berupa angka." })
    .int("Kapasitas tamu harus berupa bilangan bulat.")
    .min(1, "Kapasitas tamu minimal 1 orang.")
    .max(20, "Kapasitas tamu maksimal 20 orang."),
  bedType: z
    .string()
    .trim()
    .min(2, "Tipe tempat tidur wajib diisi.")
    .max(80, "Tipe tempat tidur maksimal 80 karakter."),
  highlights: z
    .array(z.string().trim().min(1).max(80))
    .max(8, "Maksimal 8 poin keunggulan kamar.")
    .default([]),
  facilities: z
    .array(z.string().trim().min(1).max(80))
    .max(25, "Maksimal 25 item fasilitas kamar.")
    .default([]),
  unitNumbers: z
    .array(z.string().trim().min(1).max(20))
    .max(50, "Maksimal 50 nomor unit kamar.")
    .optional(),
  sortOrder: z.coerce
    .number({ message: "Urutan tampilan harus berupa angka." })
    .int("Urutan tampilan harus berupa bilangan bulat.")
    .min(0, "Urutan tampilan tidak boleh negatif.")
    .max(999, "Urutan tampilan maksimal 999."),
  isActive: z.boolean().default(true),
};

export const adminRoomCreateSchema = z.object(roomBaseFields);
export type AdminRoomCreateInput = z.input<typeof adminRoomCreateSchema>;

export const adminRoomUpdateSchema = z.object({
  id: z.uuid("ID tipe kamar tidak valid."),
  ...roomBaseFields,
});
export type AdminRoomUpdateInput = z.input<typeof adminRoomUpdateSchema>;

export const adminRoomToggleSchema = z.object({
  roomId: z.uuid("ID tipe kamar tidak valid."),
  isActive: z.boolean(),
});
export type AdminRoomToggleInput = z.input<typeof adminRoomToggleSchema>;

export const adminRoomDeleteSchema = z.object({
  roomId: z.uuid("ID tipe kamar tidak valid."),
});
export type AdminRoomDeleteInput = z.input<typeof adminRoomDeleteSchema>;

// ============================================================================
// Tab 2: Tarif & Kebijakan
// ============================================================================

export const adminVillaPricingPolicySchema = z.object({
  weekdayPrice: z.coerce
    .number({ message: "Tarif hari kerja harus berupa angka." })
    .int("Tarif hari kerja harus berupa bilangan bulat Rupiah.")
    .min(0, "Tarif hari kerja tidak boleh negatif.")
    .max(1_000_000_000, "Tarif hari kerja melebihi batas wajar."),
  weekendPrice: z.coerce
    .number({ message: "Tarif akhir pekan harus berupa angka." })
    .int("Tarif akhir pekan harus berupa bilangan bulat Rupiah.")
    .min(0, "Tarif akhir pekan tidak boleh negatif.")
    .max(1_000_000_000, "Tarif akhir pekan melebihi batas wajar."),
  weekendNights: z
    .array(
      z.coerce
        .number({ message: "Kode hari akhir pekan tidak valid." })
        .int("Kode hari akhir pekan harus bilangan bulat.")
        .min(0, "Kode hari minimal 0 (Minggu).")
        .max(6, "Kode hari maksimal 6 (Sabtu).")
    )
    .transform((days) => normalizeWeekendNights(days)),
  dpPercentage: z.coerce
    .number({ message: "Persentase DP harus berupa angka." })
    .int("Persentase DP harus berupa bilangan bulat.")
    .min(10, "Persentase DP minimal 10%.")
    .max(100, "Persentase DP maksimal 100%."),
  holdHours: z.coerce
    .number({ message: "Batas waktu tahan jadwal harus berupa angka." })
    .int("Batas waktu tahan jadwal harus berupa bilangan bulat jam.")
    .min(1, "Batas waktu tahan jadwal minimal 1 jam.")
    .max(168, "Batas waktu tahan jadwal maksimal 168 jam (7 hari)."),
  maxNightsOnline: z.coerce
    .number({ message: "Maksimal lama menginap online harus berupa angka." })
    .int("Maksimal lama menginap online harus berupa bilangan bulat.")
    .min(1, "Maksimal lama menginap online minimal 1 malam.")
    .max(90, "Maksimal lama menginap online maksimal 90 malam."),
  checkInTime: z
    .string()
    .trim()
    .regex(
      time24hPattern,
      "Format jam check-in harus HH:MM (contoh: 14:00)."
    ),
  checkOutTime: z
    .string()
    .trim()
    .regex(
      time24hPattern,
      "Format jam check-out harus HH:MM (contoh: 12:00)."
    ),
  bookingPolicy: z
    .string()
    .trim()
    .min(5, "Kebijakan pemesanan wajib diisi minimal 5 karakter.")
    .max(4000, "Kebijakan pemesanan maksimal 4000 karakter."),
  cancellationPolicy: z
    .string()
    .trim()
    .min(5, "Kebijakan pembatalan wajib diisi minimal 5 karakter.")
    .max(4000, "Kebijakan pembatalan maksimal 4000 karakter."),
});

export type AdminVillaPricingPolicyInput = z.input<
  typeof adminVillaPricingPolicySchema
>;

// ============================================================================
// Tab 3: Fasilitas (CRUD)
// ============================================================================

const facilityBaseFields = {
  name: z
    .string()
    .trim()
    .min(2, "Nama fasilitas wajib diisi minimal 2 karakter.")
    .max(100, "Nama fasilitas maksimal 100 karakter."),
  iconName: z.enum(FACILITY_ICON_KEYS, {
    message: "Pilih ikon fasilitas yang tersedia.",
  }),
  description: z
    .string()
    .trim()
    .max(300, "Deskripsi fasilitas maksimal 300 karakter.")
    .optional()
    .default(""),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce
    .number({ message: "Urutan tampilan harus berupa angka." })
    .int("Urutan tampilan harus berupa bilangan bulat.")
    .min(0, "Urutan tampilan tidak boleh negatif.")
    .max(9999, "Urutan tampilan maksimal 9999."),
};

export const adminFacilityCreateSchema = z.object(facilityBaseFields);
export type AdminFacilityCreateInput = z.input<typeof adminFacilityCreateSchema>;

export const adminFacilityUpdateSchema = z.object({
  id: z.uuid("ID fasilitas tidak valid."),
  ...facilityBaseFields,
});
export type AdminFacilityUpdateInput = z.input<typeof adminFacilityUpdateSchema>;

export const adminFacilityToggleSchema = z.object({
  facilityId: z.uuid("ID fasilitas tidak valid."),
  field: z.enum(["is_featured", "is_active"], {
    message: "Jenis pengaturan fasilitas tidak valid.",
  }),
  value: z.boolean(),
});
export type AdminFacilityToggleInput = z.input<typeof adminFacilityToggleSchema>;

export const adminFacilityReorderSchema = z.object({
  facilityId: z.uuid("ID fasilitas tidak valid."),
  direction: z.enum(["up", "down"], {
    message: "Arah perpindahan tidak valid.",
  }),
});
export type AdminFacilityReorderInput = z.input<
  typeof adminFacilityReorderSchema
>;

export const adminFacilityDeleteSchema = z.object({
  facilityId: z.uuid("ID fasilitas tidak valid."),
});
export type AdminFacilityDeleteInput = z.input<typeof adminFacilityDeleteSchema>;

// ============================================================================
// Tab 4: Galeri Foto & Validasi Magic Bytes Gambar
// ============================================================================

/**
 * Mendeteksi tipe gambar galeri villa berdasarkan magic bytes header file.
 * Hanya mengizinkan JPEG (FFD8FF), PNG (89504E470D0A1A0A), dan WEBP (RIFF....WEBP).
 */
export function detectGalleryImageMimeFromMagicBytes(
  bytes: Uint8Array
): AllowedGalleryImageMime | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export type GalleryImageValidationResult =
  | {
      ok: true;
      mimeType: AllowedGalleryImageMime;
      extension: AllowedGalleryImageExtension;
    }
  | {
      ok: false;
      message: string;
    };

/**
 * Memvalidasi file foto galeri villa secara ketat di server:
 * ukuran (maks 5 MB), ekstensi, MIME, dan magic bytes (JPG/PNG/WEBP saja).
 */
export function validateGalleryImageFile(input: {
  fileName: string;
  mimeType: string;
  size: number;
  bytes: Uint8Array;
}): GalleryImageValidationResult {
  if (input.size <= 0 || input.bytes.length === 0) {
    return {
      ok: false,
      message: "File foto kosong. Silakan pilih foto yang valid.",
    };
  }

  if (
    input.size > MAX_GALLERY_IMAGE_SIZE_BYTES ||
    input.bytes.length > MAX_GALLERY_IMAGE_SIZE_BYTES
  ) {
    return {
      ok: false,
      message: "Ukuran file foto maksimal 5 MB.",
    };
  }

  const detectedMime = detectGalleryImageMimeFromMagicBytes(input.bytes);
  if (!detectedMime) {
    return {
      ok: false,
      message:
        "Format foto tidak didukung. Unggah gambar berformat JPG, PNG, atau WEBP.",
    };
  }

  const rawNormalizedMime = input.mimeType.trim().toLowerCase();
  const normalizedMime =
    rawNormalizedMime === "image/jpg" ? "image/jpeg" : rawNormalizedMime;
  if (normalizedMime && normalizedMime !== detectedMime) {
    return {
      ok: false,
      message:
        "Isi file tidak cocok dengan tipe gambar yang dikirim. Gunakan gambar JPG, PNG, atau WEBP asli.",
    };
  }

  const rawExt = input.fileName.split(".").pop()?.trim().toLowerCase() ?? "";
  const allowedExtensions = GALLERY_MIME_TO_ALLOWED_EXTENSIONS[detectedMime];
  if (!rawExt || !allowedExtensions.includes(rawExt)) {
    return {
      ok: false,
      message:
        "Ekstensi file tidak cocok dengan isi gambar. Gunakan ekstensi .jpg, .jpeg, .png, atau .webp.",
    };
  }

  return {
    ok: true,
    mimeType: detectedMime,
    extension: GALLERY_MIME_TO_CANONICAL_EXTENSION[detectedMime],
  };
}

/**
 * Membuat path penyimpanan unik di bucket publik `villa-gallery`.
 * Pola: `gallery/${timestampMs}-${id}.${extension}`
 */
export function buildVillaGalleryStoragePath(
  extension: AllowedGalleryImageExtension,
  timestampMs: number = Date.now(),
  id: string = globalThis.crypto.randomUUID()
): string {
  return `gallery/${timestampMs}-${id}.${extension}`;
}

export const adminGalleryUploadFieldsSchema = z.object({
  category: z.enum(GALLERY_CATEGORY_VALUES, {
    message: "Pilih kategori ruangan yang valid.",
  }),
  altText: z
    .string()
    .trim()
    .min(2, "Teks alternatif foto wajib diisi minimal 2 karakter.")
    .max(160, "Teks alternatif foto maksimal 160 karakter."),
  caption: z
    .string()
    .trim()
    .max(240, "Keterangan foto maksimal 240 karakter.")
    .optional()
    .default(""),
  roomId: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (value) => value === "" || z.uuid().safeParse(value).success,
      "Pilihan tipe kamar tidak valid."
    ),
  isCover: z.boolean().default(false),
});

export type AdminGalleryUploadFieldsInput = z.input<
  typeof adminGalleryUploadFieldsSchema
>;

export const adminGalleryUpdateMetaSchema = z.object({
  photoId: z.uuid("ID foto tidak valid."),
  category: z.enum(GALLERY_CATEGORY_VALUES, {
    message: "Pilih kategori ruangan yang valid.",
  }),
  altText: z
    .string()
    .trim()
    .min(2, "Teks alternatif foto wajib diisi minimal 2 karakter.")
    .max(160, "Teks alternatif foto maksimal 160 karakter."),
  caption: z
    .string()
    .trim()
    .max(240, "Keterangan foto maksimal 240 karakter.")
    .optional()
    .default(""),
  roomId: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine(
      (value) => value === "" || z.uuid().safeParse(value).success,
      "Pilihan tipe kamar tidak valid."
    ),
});

export type AdminGalleryUpdateMetaInput = z.input<
  typeof adminGalleryUpdateMetaSchema
>;

export const adminGalleryReorderSchema = z.object({
  photoId: z.uuid("ID foto tidak valid."),
  direction: z.enum(["up", "down"], {
    message: "Arah perpindahan tidak valid.",
  }),
});

export type AdminGalleryReorderInput = z.input<typeof adminGalleryReorderSchema>;

export const adminGalleryPhotoIdSchema = z.object({
  photoId: z.uuid("ID foto tidak valid."),
});

export type AdminGalleryPhotoIdInput = z.input<typeof adminGalleryPhotoIdSchema>;

// ============================================================================
// Tab 5: Rekening & Kontak
// ============================================================================

export const adminVillaContactPaymentSchema = z.object({
  bankName: z
    .string()
    .trim()
    .min(2, "Nama bank wajib diisi minimal 2 karakter.")
    .max(80, "Nama bank maksimal 80 karakter."),
  bankAccountNumber: z
    .string()
    .trim()
    .min(4, "Nomor rekening wajib diisi minimal 4 karakter.")
    .max(50, "Nomor rekening maksimal 50 karakter.")
    .regex(
      /^[0-9\s\-]{4,50}$/,
      "Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung."
    ),
  bankAccountHolder: z
    .string()
    .trim()
    .min(2, "Nama pemilik rekening wajib diisi minimal 2 karakter.")
    .max(120, "Nama pemilik rekening maksimal 120 karakter."),
  paymentNotes: z
    .string()
    .trim()
    .max(600, "Catatan pembayaran maksimal 600 karakter.")
    .optional()
    .default(""),
  whatsappNumber: z
    .string()
    .trim()
    .min(1, "Nomor WhatsApp pengelola wajib diisi.")
    .refine(
      (value) => normalizeIndonesianPhone(value) !== null,
      "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890 atau 6281234567890)."
    ),
  contactEmail: z
    .string()
    .trim()
    .max(160, "Alamat email maksimal 160 karakter.")
    .refine(
      (value) => value === "" || emailValidator.safeParse(value).success,
      "Format alamat email tidak valid."
    )
    .optional()
    .default(""),
  instagramHandle: z
    .string()
    .trim()
    .max(120, "Handle atau tautan Instagram maksimal 120 karakter.")
    .refine(
      (value) => isValidInstagramInput(value),
      "Masukkan handle Instagram yang valid (contoh: @villa.id) atau tautan https://instagram.com/..."
    )
    .optional()
    .default(""),
});

export type AdminVillaContactPaymentInput = z.input<
  typeof adminVillaContactPaymentSchema
>;

// ============================================================================
// Pure Reorder Helper (menangani sort_order duplikat dengan rapi)
// ============================================================================

export interface SortableItemRef {
  id: string;
  sort_order: number;
}

export interface ReorderUpdateEntry {
  id: string;
  sort_order: number;
}

/**
 * Menghitung daftar pembaruan `sort_order` yang deterministik (1..N) saat memindahkan
 * satu item naik/turun, termasuk saat beberapa item sebelumnya memiliki `sort_order` sama.
 */
export function computeReorderedSortUpdates(
  items: readonly SortableItemRef[],
  targetId: string,
  direction: "up" | "down"
): ReorderUpdateEntry[] {
  const currentIndex = items.findIndex((item) => item.id === targetId);
  if (currentIndex === -1) {
    return [];
  }

  const swapIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  if (swapIndex < 0 || swapIndex >= items.length) {
    return [];
  }

  const reordered = [...items];
  const [moved] = reordered.splice(currentIndex, 1);
  reordered.splice(swapIndex, 0, moved);

  const updates: ReorderUpdateEntry[] = [];
  reordered.forEach((item, index) => {
    const nextSortOrder = index + 1;
    if (item.sort_order !== nextSortOrder) {
      updates.push({
        id: item.id,
        sort_order: nextSortOrder,
      });
    }
  });

  return updates;
}
