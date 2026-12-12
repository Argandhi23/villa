import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  VILLA_CACHE_TAGS,
  type PublicVillaFacility,
  type PublicVillaGalleryItem,
  type PublicVillaRoom,
  type PublicVillaSettings,
  type PublicVillaStorefrontData,
} from "@/features/villa/types";
import { resolveVillaGalleryPublicUrl } from "@/features/villa/villa-utils";

const PUBLIC_VILLA_REVALIDATE_SECONDS = 3600;

/**
 * Stateless public Supabase client tanpa cookie untuk fungsi `unstable_cache`.
 * Hanya menggunakan publishable/anon key sehingga tetap tunduk penuh pada RLS `anon`
 * (baca-saja untuk tabel katalog publik `villa_settings`, `villa_facilities`, `villa_gallery`).
 */
function createPublicCacheSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Konfigurasi Supabase publik belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY telah diisi."
    );
  }

  return createClient<Database>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

const fetchCachedVillaSettings = unstable_cache(
  async (): Promise<PublicVillaSettings | null> => {
    const supabase = createPublicCacheSupabaseClient();

    const { data, error } = await supabase
      .from("villa_settings")
      .select(
        "name, tagline, short_description, full_description, address, maps_url, max_guests, bedrooms, bathrooms, check_in_time, check_out_time, timezone, weekday_price, weekend_price, weekend_nights, dp_percentage, hold_hours, max_nights_online, whatsapp_number, contact_email, instagram_handle, booking_policy, cancellation_policy"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      throw new Error(
        `Gagal memuat informasi pengaturan villa: ${error.message}`
      );
    }

    if (!data) {
      return null;
    }

    return {
      name: data.name,
      tagline: data.tagline,
      short_description: data.short_description,
      full_description: data.full_description,
      address: data.address,
      maps_url: data.maps_url,
      max_guests: Number(data.max_guests),
      bedrooms: Number(data.bedrooms),
      bathrooms: Number(data.bathrooms),
      check_in_time: data.check_in_time,
      check_out_time: data.check_out_time,
      timezone: data.timezone,
      weekday_price: Number(data.weekday_price),
      weekend_price: Number(data.weekend_price),
      weekend_nights: (data.weekend_nights ?? [5, 6]).map(Number),
      dp_percentage: Number(data.dp_percentage),
      hold_hours: Number(data.hold_hours),
      max_nights_online: Number(data.max_nights_online),
      whatsapp_number: data.whatsapp_number,
      contact_email: data.contact_email,
      instagram_handle: data.instagram_handle,
      booking_policy: data.booking_policy,
      cancellation_policy: data.cancellation_policy,
    };
  },
  ["public-villa-settings-v2"],
  {
    revalidate: PUBLIC_VILLA_REVALIDATE_SECONDS,
    tags: [VILLA_CACHE_TAGS.settings],
  }
);

const fetchCachedVillaFacilities = unstable_cache(
  async (): Promise<PublicVillaFacility[]> => {
    const supabase = createPublicCacheSupabaseClient();

    const { data, error } = await supabase
      .from("villa_facilities")
      .select("id, name, description, icon_name, is_featured, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error(`Gagal memuat daftar fasilitas villa: ${error.message}`);
    }

    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      icon_name: row.icon_name,
      is_featured: Boolean(row.is_featured),
      sort_order: Number(row.sort_order),
    }));
  },
  ["public-villa-facilities-v2"],
  {
    revalidate: PUBLIC_VILLA_REVALIDATE_SECONDS,
    tags: [VILLA_CACHE_TAGS.facilities],
  }
);

const fetchCachedVillaRooms = unstable_cache(
  async (): Promise<PublicVillaRoom[]> => {
    const supabase = createPublicCacheSupabaseClient();

    const [roomsRes, unitsRes] = await Promise.all([
      supabase
        .from("rooms")
        .select(
          "id, slug, name, short_description, description, weekday_price, weekend_price, max_guests, bed_type, highlights, facilities, sort_order"
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("room_units")
        .select("id, room_id, unit_number, unit_label, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("unit_number", { ascending: true }),
    ]);

    if (roomsRes.error) {
      throw new Error(`Gagal memuat daftar tipe kamar: ${roomsRes.error.message}`);
    }
    if (unitsRes.error) {
      throw new Error(`Gagal memuat daftar unit kamar: ${unitsRes.error.message}`);
    }

    const unitsByRoomId = new Map<string, PublicVillaRoom["units"]>();
    for (const unit of unitsRes.data ?? []) {
      const list = unitsByRoomId.get(unit.room_id) ?? [];
      list.push({
        id: unit.id,
        room_id: unit.room_id,
        unit_number: unit.unit_number,
        unit_label: unit.unit_label,
        sort_order: Number(unit.sort_order),
      });
      unitsByRoomId.set(unit.room_id, list);
    }

    return (roomsRes.data ?? []).map((row) => {
      const units = unitsByRoomId.get(row.id) ?? [];
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        short_description: row.short_description,
        description: row.description,
        weekday_price: Number(row.weekday_price),
        weekend_price: Number(row.weekend_price),
        max_guests: Number(row.max_guests),
        bed_type: row.bed_type,
        highlights: Array.isArray(row.highlights)
          ? row.highlights.filter((item): item is string => typeof item === "string")
          : [],
        facilities: Array.isArray(row.facilities)
          ? row.facilities.filter((item): item is string => typeof item === "string")
          : [],
        unit_count: units.length,
        units,
        sort_order: Number(row.sort_order),
      };
    });
  },
  ["public-villa-rooms-v2"],
  {
    revalidate: PUBLIC_VILLA_REVALIDATE_SECONDS,
    tags: [VILLA_CACHE_TAGS.rooms],
  }
);

const fetchCachedVillaGallery = unstable_cache(
  async (): Promise<PublicVillaGalleryItem[]> => {
    const supabase = createPublicCacheSupabaseClient();

    const { data, error } = await supabase
      .from("villa_gallery")
      .select(
        "id, storage_path, category, caption, alt_text, is_cover, sort_order, room_id"
      )
      .order("is_cover", { ascending: false })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error(`Gagal memuat galeri foto villa: ${error.message}`);
    }

    const items: PublicVillaGalleryItem[] = [];
    for (const row of data ?? []) {
      const rawPath = row.storage_path?.trim();
      if (!rawPath) {
        continue;
      }

      const publicUrl = resolveVillaGalleryPublicUrl(rawPath, (cleanPath) => {
        const { data: publicUrlData } = supabase.storage
          .from("villa-gallery")
          .getPublicUrl(cleanPath);
        return publicUrlData?.publicUrl;
      });

      if (!publicUrl) {
        continue;
      }

      items.push({
        id: row.id,
        storage_path: rawPath,
        public_url: publicUrl,
        category: row.category,
        caption: row.caption,
        alt_text: row.alt_text,
        is_cover: Boolean(row.is_cover),
        sort_order: Number(row.sort_order),
        room_id: row.room_id ?? null,
      });
    }

    return items;
  },
  ["public-villa-gallery-v3"],
  {
    revalidate: PUBLIC_VILLA_REVALIDATE_SECONDS,
    tags: [VILLA_CACHE_TAGS.gallery],
  }
);

export interface CachedBookingVillaSettings extends PublicVillaSettings {
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  payment_notes: string | null;
}

const fetchCachedBookingVillaSettings = unstable_cache(
  async (): Promise<CachedBookingVillaSettings | null> => {
    const supabase = createPublicCacheSupabaseClient();

    const { data, error } = await supabase
      .from("villa_settings")
      .select(
        "name, tagline, short_description, full_description, address, maps_url, max_guests, bedrooms, bathrooms, check_in_time, check_out_time, timezone, weekday_price, weekend_price, weekend_nights, dp_percentage, hold_hours, max_nights_online, bank_name, bank_account_number, bank_account_holder, payment_notes, whatsapp_number, contact_email, instagram_handle, booking_policy, cancellation_policy"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      throw new Error(
        `Gagal memuat informasi pengaturan villa: ${error.message}`
      );
    }

    if (!data) {
      return null;
    }

    return {
      name: data.name,
      tagline: data.tagline,
      short_description: data.short_description,
      full_description: data.full_description,
      address: data.address,
      maps_url: data.maps_url,
      max_guests: Number(data.max_guests),
      bedrooms: Number(data.bedrooms),
      bathrooms: Number(data.bathrooms),
      check_in_time: data.check_in_time,
      check_out_time: data.check_out_time,
      timezone: data.timezone,
      weekday_price: Number(data.weekday_price),
      weekend_price: Number(data.weekend_price),
      weekend_nights: (data.weekend_nights ?? [5, 6]).map(Number),
      dp_percentage: Number(data.dp_percentage),
      hold_hours: Number(data.hold_hours),
      max_nights_online: Number(data.max_nights_online),
      bank_name: data.bank_name,
      bank_account_number: data.bank_account_number,
      bank_account_holder: data.bank_account_holder,
      payment_notes: data.payment_notes,
      whatsapp_number: data.whatsapp_number,
      contact_email: data.contact_email,
      instagram_handle: data.instagram_handle,
      booking_policy: data.booking_policy,
      cancellation_policy: data.cancellation_policy,
    };
  },
  ["public-villa-booking-settings-v2"],
  {
    revalidate: PUBLIC_VILLA_REVALIDATE_SECONDS,
    tags: [VILLA_CACHE_TAGS.settings],
  }
);

/**
 * Mengambil pengaturan publik villa (ter-cache tag `villa-settings` + dedup per request).
 */
export const getPublicVillaSettings = cache(async () =>
  fetchCachedVillaSettings()
);

/**
 * Mengambil pengaturan lengkap villa termasuk rekening transfer (ter-cache tag `villa-settings`
 * dan langsung di-invalidate via `updateTag` saat pengelola menyimpan pengaturan).
 */
export const getCachedBookingVillaSettings = cache(async () =>
  fetchCachedBookingVillaSettings()
);

/**
 * Mengambil seluruh fasilitas aktif villa (ter-cache tag `villa-facilities` + dedup per request).
 */
export const getPublicVillaFacilities = cache(async () =>
  fetchCachedVillaFacilities()
);

/**
 * Mengambil seluruh tipe kamar aktif (ter-cache tag `villa-rooms` + dedup per request).
 */
export const getPublicVillaRooms = cache(async () =>
  fetchCachedVillaRooms()
);

/**
 * Mengambil seluruh foto galeri villa (ter-cache tag `villa-gallery` + dedup per request).
 */
export const getPublicVillaGallery = cache(async () =>
  fetchCachedVillaGallery()
);

/**
 * Mengambil data storefront publik lengkap secara paralel (tanpa waterfall).
 */
export const getPublicVillaStorefrontData = cache(
  async (): Promise<PublicVillaStorefrontData> => {
    const [settings, rooms, facilities, gallery] = await Promise.all([
      getPublicVillaSettings(),
      getPublicVillaRooms(),
      getPublicVillaFacilities(),
      getPublicVillaGallery(),
    ]);

    return {
      settings,
      rooms,
      facilities,
      gallery,
    };
  }
);
