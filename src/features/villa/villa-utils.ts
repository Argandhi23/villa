import { parseIsoDateStrict } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import type {
  GalleryCategory,
  GalleryCategoryTab,
  GalleryFilterValue,
  PublicVillaFacility,
  PublicVillaGalleryItem,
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
 * (mis. "Jl. Pondok Rummi Asri No. 18, Cisarua, Kabupaten Bogor, Jawa Barat 16750" -> "Cisarua, Kabupaten Bogor").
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
 * Mengonversi handle Instagram (mis. "@villapondokrummi") menjadi URL aman.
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

/**
 * Membangun URL tujuan `/booking` dari Quick Availability Bar.
 */
export function buildQuickAvailabilityHref(params: {
  checkIn?: string;
  checkOut?: string;
  guests?: number;
}): { ok: true; href: string } | { ok: false; error: string } {
  const checkIn = params.checkIn?.trim() ?? "";
  const checkOut = params.checkOut?.trim() ?? "";
  const guests = params.guests;

  const query = new URLSearchParams();

  if (checkIn && !parseIsoDateStrict(checkIn)) {
    return {
      ok: false,
      error: "Format tanggal check-in tidak valid.",
    };
  }

  if (checkOut && !parseIsoDateStrict(checkOut)) {
    return {
      ok: false,
      error: "Format tanggal check-out tidak valid.",
    };
  }

  if (checkOut && !checkIn) {
    return {
      ok: false,
      error: "Pilih tanggal check-in terlebih dahulu sebelum memilih check-out.",
    };
  }

  if (checkIn && checkOut && checkOut <= checkIn) {
    return {
      ok: false,
      error: "Tanggal check-out harus setelah tanggal check-in.",
    };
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
