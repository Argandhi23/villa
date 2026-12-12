import {
  addDaysIso,
  diffDaysIso,
  formatWeekendNightsLabel,
} from "@/features/availability/calendar-utils";
import {
  getIndonesianTimeZoneAbbr,
  getTodayJakartaIso,
  parseIsoDateStrict,
} from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import type {
  GalleryCategory,
  GalleryCategoryTab,
  GalleryFilterValue,
  PublicVillaFacility,
  PublicVillaGalleryItem,
  PublicVillaRoom,
  PublicVillaSettings,
} from "@/features/villa/types";

export const GALLERY_CATEGORY_LABELS: Record<GalleryCategory, string> = {
  bedroom: "Kamar Tidur",
  living_room: "Ruang Keluarga",
  pool: "Kolam Renang",
  kitchen: "Dapur & Makan",
  exterior: "Taman & Eksterior",
  bathroom: "Kamar Mandi",
  other: "Lainnya",
};

export const GALLERY_CATEGORY_ORDER: readonly GalleryCategory[] = [
  "bedroom",
  "living_room",
  "pool",
  "kitchen",
  "exterior",
  "bathroom",
  "other",
] as const;

export function getGalleryCategoryLabel(category: GalleryCategory): string {
  return GALLERY_CATEGORY_LABELS[category] ?? "Lainnya";
}

/**
 * Memeriksa apakah `storage_path` merujuk aset statis lokal aman di dalam `/images/`
 * (dipakai untuk seed bawaan / fallback offline agar tetap dapat diedit dan dihapus dari Admin).
 */
export function isLocalVillaGalleryPath(
  storagePath: string | null | undefined
): boolean {
  if (!storagePath) {
    return false;
  }
  const trimmed = storagePath.trim();
  if (!trimmed.startsWith("/images/") || trimmed.startsWith("//")) {
    return false;
  }
  if (trimmed.includes("..") || trimmed.includes("\\")) {
    return false;
  }
  return /^\/images\/[a-zA-Z0-9/._-]+$/.test(trimmed);
}

/**
 * Menyelesaikan `storage_path` galeri menjadi URL publik yang aman:
 * - Path lokal aman `/images/...` dikembalikan langsung (berfungsi offline / fresh deploy).
 * - Path object Supabase Storage diselesaikan melalui `getStoragePublicUrl`.
 */
export function resolveVillaGalleryPublicUrl(
  storagePath: string | null | undefined,
  getStoragePublicUrl: (cleanStoragePath: string) => string | null | undefined
): string | null {
  if (!storagePath) {
    return null;
  }

  const trimmed = storagePath.trim();
  if (!trimmed) {
    return null;
  }

  if (isLocalVillaGalleryPath(trimmed)) {
    return trimmed;
  }

  const cleanPath = trimmed.replace(/^\/+/, "");
  if (!cleanPath) {
    return null;
  }

  return getStoragePublicUrl(cleanPath) || null;
}

/**
 * Memvalidasi query parameter `?kategori=` menjadi nilai filter galeri yang sah.
 */
export function parseGalleryCategoryParam(
  raw: string | null | undefined
): GalleryFilterValue {
  if (!raw) {
    return "all";
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === "all") {
    return "all";
  }
  if ((GALLERY_CATEGORY_ORDER as readonly string[]).includes(normalized)) {
    return normalized as GalleryCategory;
  }
  return "all";
}

/**
 * Memilih sorotan ruangan yang beragam untuk strip horizontal Beranda:
 * memprioritaskan variasi kategori ruangan (1 foto per kategori terlebih dahulu),
 * mengecualikan foto sampul utama apabila tersedia lebih dari 1 foto.
 */
export function pickDiverseRoomHighlightPhotos(
  photos: readonly PublicVillaGalleryItem[],
  maxCount = 5
): PublicVillaGalleryItem[] {
  if (photos.length === 0 || maxCount <= 0) {
    return [];
  }

  const cover = photos.find((photo) => photo.is_cover) ?? photos[0];
  const candidates =
    photos.length > 1
      ? photos.filter((photo) => photo.id !== cover.id)
      : [...photos];

  const picked: PublicVillaGalleryItem[] = [];
  const seenCategories = new Set<GalleryCategory>();
  const deferred: PublicVillaGalleryItem[] = [];

  for (const photo of candidates) {
    if (!seenCategories.has(photo.category)) {
      seenCategories.add(photo.category);
      picked.push(photo);
      if (picked.length >= maxCount) {
        return picked;
      }
    } else {
      deferred.push(photo);
    }
  }

  for (const photo of deferred) {
    if (picked.length >= maxCount) {
      break;
    }
    picked.push(photo);
  }

  return picked;
}

/**
 * Membangun daftar tab filter galeri secara dinamis:
 * - Hanya menampilkan kategori yang memiliki minimal 1 foto.
 * - Otomatis memetakan `other` -> `Lainnya`.
 * - Mengembalikan array kosong apabila belum ada foto sama sekali.
 */
export function buildActiveGalleryCategories(
  photos: readonly PublicVillaGalleryItem[]
): GalleryCategoryTab[] {
  if (photos.length === 0) {
    return [];
  }

  const counts = new Map<GalleryCategory, number>();
  for (const photo of photos) {
    counts.set(photo.category, (counts.get(photo.category) ?? 0) + 1);
  }

  const tabs: GalleryCategoryTab[] = [
    {
      value: "all",
      label: "Semua",
      count: photos.length,
    },
  ];

  for (const category of GALLERY_CATEGORY_ORDER) {
    const count = counts.get(category) ?? 0;
    if (count > 0) {
      tabs.push({
        value: category,
        label: getGalleryCategoryLabel(category),
        count,
      });
    }
  }

  return tabs;
}

export function filterGalleryPhotos(
  photos: readonly PublicVillaGalleryItem[],
  category: GalleryFilterValue
): PublicVillaGalleryItem[] {
  if (category === "all") {
    return [...photos];
  }
  return photos.filter((photo) => photo.category === category);
}

/**
 * Memilih foto sampul utama dan pratinjau galeri (maks 5 foto unik)
 * dengan menghormati `is_cover` serta `sort_order` dari database.
 */
export function resolveHeroAndPreviewPhotos(
  photos: readonly PublicVillaGalleryItem[],
  maxPreview = 5
): {
  coverPhoto: PublicVillaGalleryItem | null;
  previewPhotos: PublicVillaGalleryItem[];
  remainingCount: number;
} {
  if (photos.length === 0) {
    return {
      coverPhoto: null,
      previewPhotos: [],
      remainingCount: 0,
    };
  }

  const coverPhoto = photos.find((photo) => photo.is_cover) ?? photos[0];
  const ordered = [
    coverPhoto,
    ...photos.filter((photo) => photo.id !== coverPhoto.id),
  ];
  const previewPhotos = ordered.slice(0, Math.max(1, maxPreview));
  const remainingCount = Math.max(0, ordered.length - previewPhotos.length);

  return {
    coverPhoto,
    previewPhotos,
    remainingCount,
  };
}

/**
 * Memilih fasilitas unggulan dari data aktif DB (tanpa pernah mengarang fasilitas bawaan).
 * Memprioritaskan `is_featured = true`, dan bila belum ada yang ditandai unggulan,
 * mengambil daftar fasilitas aktif teratas dari DB.
 */
export function getFeaturedFacilities(
  facilities: readonly PublicVillaFacility[],
  limit = 6
): PublicVillaFacility[] {
  if (facilities.length === 0 || limit <= 0) {
    return [];
  }

  const featured = facilities.filter((facility) => facility.is_featured);
  if (featured.length > 0) {
    return featured.slice(0, limit);
  }

  return facilities.slice(0, limit);
}

/**
 * Mengembalikan tarif terendah per malam antara hari kerja dan akhir pekan.
 */
export function getStartingNightlyPrice(
  settings: Pick<PublicVillaSettings, "weekday_price" | "weekend_price">
): number {
  const weekday = Number.isFinite(settings.weekday_price)
    ? Math.max(0, settings.weekday_price)
    : 0;
  const weekend = Number.isFinite(settings.weekend_price)
    ? Math.max(0, settings.weekend_price)
    : 0;

  return Math.min(weekday, weekend);
}

/**
 * Memecah deskripsi panjang menjadi paragraf terpisah berdasarkan baris kosong.
 */
export function splitTextBlocks(text: string): string[] {
  return text
    .split(/\r?\n\s*\r?\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

/**
 * Memecah teks kebijakan menjadi daftar poin bersih tanpa penomoran ganda.
 */
export function splitPolicyItems(text: string): string[] {
  return text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^(?:\d+[.)]\s*|[-•*]\s+)/, "").trim())
    .filter(Boolean);
}

/**
 * Mengekstrak ringkasan area lokasi dari alamat lengkap untuk meta hero
 * (mis. "Jl. Sarangan-Cemorosewu RT.01/RW.01, Sarangan, Kec. Plaosan, Kabupaten Magetan, Jawa Timur 63361" -> "Sarangan, Kec. Plaosan").
 */
export function extractShortLocation(address: string): string {
  const cleaned = address.trim();
  if (!cleaned) {
    return "";
  }

  const segments = cleaned
    .split(",")
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length >= 3) {
    return `${segments[1]}, ${segments[2]}`;
  }

  if (segments.length === 2) {
    return segments[1];
  }

  return cleaned;
}

/**
 * Memastikan URL eksternal hanya mengizinkan protokol http/https yang aman.
 */
export function sanitizeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) {
    return null;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Mengonversi handle Instagram (mis. "@villa.id") menjadi URL aman.
 */
export function buildInstagramUrl(
  rawHandle: string | null | undefined
): string | null {
  if (!rawHandle) {
    return null;
  }

  const trimmed = rawHandle.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return sanitizeExternalUrl(trimmed);
  }

  const handle = trimmed.replace(/^@+/, "").trim();
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
    return null;
  }

  return `https://instagram.com/${handle}`;
}

/**
 * Membangun tautan WhatsApp aman untuk pertanyaan umum calon tamu.
 */
export function buildGeneralInquiryWhatsAppUrl(
  whatsappNumber: string,
  villaName: string
): string | null {
  try {
    return buildWhatsAppUrl(
      whatsappNumber,
      `Halo Admin ${villaName}, saya ingin menanyakan informasi mengenai ketersediaan tanggal dan pemesanan villa.`
    );
  } catch {
    return null;
  }
}

/**
 * Membangun tautan WhatsApp aman untuk permintaan foto terbaru saat galeri kosong.
 */
export function buildGalleryInquiryWhatsAppUrl(
  whatsappNumber: string,
  villaName: string
): string | null {
  try {
    return buildWhatsAppUrl(
      whatsappNumber,
      `Halo Admin ${villaName}, bolehkah saya melihat foto terbaru area dan ruangan villa?`
    );
  } catch {
    return null;
  }
}

export { getIndonesianTimeZoneAbbr };

/**
 * Mengembalikan tanggal hari ini (YYYY-MM-DD) berdasarkan zona waktu villa
 * dengan fallback aman ke Asia/Jakarta.
 */
export function getTodayIsoInTimeZone(
  timeZone?: string | null,
  now: Date = new Date()
): string {
  const resolvedZone = timeZone?.trim();
  if (!resolvedZone || resolvedZone === "Asia/Jakarta") {
    return getTodayJakartaIso(now);
  }

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: resolvedZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);

    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback aman ke Asia/Jakarta
  }

  return getTodayJakartaIso(now);
}

/**
 * Menambahkan hari pada tanggal ISO secara aman tanpa pernah melempar error render.
 */
export function safeAddDaysIso(
  isoDate: string | null | undefined,
  days: number
): string | null {
  if (!isoDate || !parseIsoDateStrict(isoDate)) {
    return null;
  }
  try {
    return addDaysIso(isoDate, days);
  } catch {
    return null;
  }
}

/**
 * Membangun keterangan malam hari kerja (weekday) yang natural untuk segala konfigurasi `weekend_nights`.
 */
export function formatWeekdayScheduleNote(
  weekendNights: readonly number[]
): string {
  const uniqueValid = Array.from(
    new Set(weekendNights.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))
  );
  if (uniqueValid.length === 0) {
    return "Berlaku untuk seluruh malam";
  }
  if (uniqueValid.length >= 7) {
    return "Seluruh malam menggunakan tarif akhir pekan";
  }
  return `Malam selain ${formatWeekendNightsLabel(uniqueValid)}`;
}

/**
 * Membangun keterangan malam akhir pekan (weekend) yang natural untuk segala konfigurasi `weekend_nights`.
 */
export function formatWeekendScheduleNote(
  weekendNights: readonly number[]
): string {
  const uniqueValid = Array.from(
    new Set(weekendNights.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))
  );
  if (uniqueValid.length === 0) {
    return "Belum ada malam akhir pekan aktif";
  }
  if (uniqueValid.length >= 7) {
    return "Berlaku setiap malam";
  }
  return `Malam ${formatWeekendNightsLabel(uniqueValid)}`;
}

export type QuickAvailabilityInvalidField = "checkIn" | "checkOut" | "both";

export type QuickAvailabilityResult =
  | { ok: true; href: string }
  | { ok: false; error: string; invalidField: QuickAvailabilityInvalidField };

/**
 * Membangun URL tujuan `/booking` dari Quick Availability Bar dengan validasi penuh.
 */
/**
 * Mengembalikan tarif terendah per malam dari daftar tipe kamar aktif (atau pengaturan villa).
 */
export function getStartingRoomPrice(
  rooms: readonly Pick<PublicVillaRoom, "weekday_price" | "weekend_price">[],
  fallbackSettings?: Pick<PublicVillaSettings, "weekday_price" | "weekend_price"> | null
): number {
  const candidates: number[] = [];
  for (const room of rooms) {
    if (Number.isFinite(room.weekday_price) && room.weekday_price >= 0) {
      candidates.push(room.weekday_price);
    }
    if (Number.isFinite(room.weekend_price) && room.weekend_price >= 0) {
      candidates.push(room.weekend_price);
    }
  }
  if (candidates.length > 0) {
    return Math.min(...candidates);
  }
  return fallbackSettings ? getStartingNightlyPrice(fallbackSettings) : 0;
}

/**
 * Memilih foto sampul terbaik untuk satu tipe kamar dari daftar galeri publik.
 */
export function getRoomPhotos(
  gallery: readonly PublicVillaGalleryItem[],
  roomId: string
): PublicVillaGalleryItem[] {
  return gallery.filter((photo) => photo.room_id === roomId);
}

export function buildQuickAvailabilityHref(params: {
  kamar?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  todayIso?: string;
  maxCheckInIso?: string;
  maxNightsOnline?: number;
}): QuickAvailabilityResult {
  const kamar = params.kamar?.trim() ?? "";
  const checkIn = params.checkIn?.trim() ?? "";
  const checkOut = params.checkOut?.trim() ?? "";
  const guests = params.guests;
  const todayIso = params.todayIso?.trim() ?? "";
  const maxCheckInIso = params.maxCheckInIso?.trim() ?? "";
  const maxNightsOnline = params.maxNightsOnline;

  const query = new URLSearchParams();

  if (checkIn && !parseIsoDateStrict(checkIn)) {
    return {
      ok: false,
      error: "Format tanggal check-in tidak valid.",
      invalidField: "checkIn",
    };
  }

  if (checkOut && !parseIsoDateStrict(checkOut)) {
    return {
      ok: false,
      error: "Format tanggal check-out tidak valid.",
      invalidField: "checkOut",
    };
  }

  if (checkOut && !checkIn) {
    return {
      ok: false,
      error: "Pilih tanggal check-in terlebih dahulu sebelum memilih check-out.",
      invalidField: "checkIn",
    };
  }

  if (todayIso && parseIsoDateStrict(todayIso) && checkIn && checkIn < todayIso) {
    return {
      ok: false,
      error: "Tanggal check-in tidak boleh sebelum hari ini.",
      invalidField: "checkIn",
    };
  }

  if (
    maxCheckInIso &&
    parseIsoDateStrict(maxCheckInIso) &&
    checkIn &&
    checkIn > maxCheckInIso
  ) {
    return {
      ok: false,
      error:
        "Tanggal check-in berada di luar jendela pemesanan online (maksimal 12 bulan ke depan).",
      invalidField: "checkIn",
    };
  }

  if (checkIn && checkOut) {
    if (checkOut <= checkIn) {
      return {
        ok: false,
        error: "Tanggal check-out harus setelah tanggal check-in.",
        invalidField: "checkOut",
      };
    }

    const maxCheckOutIso = safeAddDaysIso(maxCheckInIso, 1);
    if (maxCheckOutIso && checkOut > maxCheckOutIso) {
      return {
        ok: false,
        error:
          "Tanggal check-out berada di luar jendela pemesanan online (maksimal 12 bulan ke depan).",
        invalidField: "checkOut",
      };
    }

    const nights = diffDaysIso(checkIn, checkOut);
    if (
      typeof maxNightsOnline === "number" &&
      Number.isInteger(maxNightsOnline) &&
      maxNightsOnline >= 1 &&
      nights > maxNightsOnline
    ) {
      return {
        ok: false,
        error: `Maksimal lama menginap per pemesanan online adalah ${maxNightsOnline} malam.`,
        invalidField: "checkOut",
      };
    }
  }

  if (kamar) {
    query.set("kamar", kamar);
  }
  if (checkIn) {
    query.set("checkIn", checkIn);
  }
  if (checkOut) {
    query.set("checkOut", checkOut);
  }
  if (typeof guests === "number" && Number.isInteger(guests) && guests >= 1) {
    query.set("guests", String(guests));
  }

  const qs = query.toString();
  return {
    ok: true,
    href: qs ? `/booking?${qs}` : "/booking",
  };
}
