import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { VILLA_GALLERY_BUCKET } from "@/features/villa/admin-schemas";
import { resolveVillaGalleryPublicUrl } from "@/features/villa/villa-utils";
import type {
  AdminVillaFacility,
  AdminVillaGalleryItem,
  AdminVillaRoom,
  AdminVillaSettings,
  AdminVillaSettingsPageData,
} from "@/features/villa/admin-types";
import type { Database } from "@/types/database";

/**
 * Mengambil seluruh data Pengaturan Informasi Villa untuk `/admin/pengaturan`
 * secara paralel menggunakan client cookie `@supabase/ssr` (`server.ts`)
 * sehingga kebijakan RLS Admin tetap aktif.
 */
export async function getAdminVillaSettingsPageData(
  supabase: SupabaseClient<Database>
): Promise<AdminVillaSettingsPageData> {
  const [settingsRes, roomsRes, facilitiesRes, galleryRes] = await Promise.all([
    supabase.from("villa_settings").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("rooms")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("villa_facilities")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("villa_gallery")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (settingsRes.error) {
    throw new Error(
      `Gagal memuat pengaturan informasi villa: ${settingsRes.error.message}`
    );
  }

  if (roomsRes.error) {
    throw new Error(
      `Gagal memuat daftar tipe kamar: ${roomsRes.error.message}`
    );
  }

  if (facilitiesRes.error) {
    throw new Error(
      `Gagal memuat daftar fasilitas villa: ${facilitiesRes.error.message}`
    );
  }

  if (galleryRes.error) {
    throw new Error(
      `Gagal memuat daftar foto galeri villa: ${galleryRes.error.message}`
    );
  }

  const settingsRow = settingsRes.data;
  const settings: AdminVillaSettings | null = settingsRow
    ? {
        id: Number(settingsRow.id),
        name: settingsRow.name,
        tagline: settingsRow.tagline,
        short_description: settingsRow.short_description,
        full_description: settingsRow.full_description,
        address: settingsRow.address,
        maps_url: settingsRow.maps_url,
        max_guests: Number(settingsRow.max_guests),
        bedrooms: Number(settingsRow.bedrooms),
        bathrooms: Number(settingsRow.bathrooms),
        check_in_time: settingsRow.check_in_time,
        check_out_time: settingsRow.check_out_time,
        timezone: settingsRow.timezone,
        weekday_price: Number(settingsRow.weekday_price),
        weekend_price: Number(settingsRow.weekend_price),
        weekend_nights: (settingsRow.weekend_nights ?? [5, 6]).map(Number),
        dp_percentage: Number(settingsRow.dp_percentage),
        hold_hours: Number(settingsRow.hold_hours),
        max_nights_online: Number(settingsRow.max_nights_online),
        bank_name: settingsRow.bank_name,
        bank_account_number: settingsRow.bank_account_number,
        bank_account_holder: settingsRow.bank_account_holder,
        payment_notes: settingsRow.payment_notes,
        whatsapp_number: settingsRow.whatsapp_number,
        contact_email: settingsRow.contact_email,
        instagram_handle: settingsRow.instagram_handle,
        booking_policy: settingsRow.booking_policy,
        cancellation_policy: settingsRow.cancellation_policy,
        updated_at: settingsRow.updated_at,
      }
    : null;

  const rooms: AdminVillaRoom[] = (roomsRes.data ?? []).map((row) => ({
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
    sort_order: Number(row.sort_order),
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  const facilities: AdminVillaFacility[] = (facilitiesRes.data ?? []).map(
    (row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      icon_name: row.icon_name,
      is_featured: Boolean(row.is_featured),
      sort_order: Number(row.sort_order),
      is_active: Boolean(row.is_active),
      created_at: row.created_at,
      updated_at: row.updated_at,
    })
  );

  const gallery: AdminVillaGalleryItem[] = [];
  for (const row of galleryRes.data ?? []) {
    const rawPath = row.storage_path.trim();
    const publicUrl = resolveVillaGalleryPublicUrl(rawPath, (cleanPath) => {
      const { data: urlData } = supabase.storage
        .from(VILLA_GALLERY_BUCKET)
        .getPublicUrl(cleanPath);
      return urlData.publicUrl;
    });

    if (!publicUrl) {
      continue;
    }

    gallery.push({
      id: row.id,
      storage_path: rawPath,
      public_url: publicUrl,
      category: row.category,
      caption: row.caption,
      alt_text: row.alt_text,
      is_cover: Boolean(row.is_cover),
      sort_order: Number(row.sort_order),
      room_id: row.room_id ?? null,
      created_at: row.created_at,
    });
  }

  return {
    settings,
    rooms,
    facilities,
    gallery,
  };
}
