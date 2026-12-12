"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import {
  adminFacilityCreateSchema,
  adminFacilityDeleteSchema,
  adminFacilityReorderSchema,
  adminFacilityToggleSchema,
  adminFacilityUpdateSchema,
  adminGalleryPhotoIdSchema,
  adminGalleryReorderSchema,
  adminGalleryUpdateMetaSchema,
  adminGalleryUploadFieldsSchema,
  adminRoomCreateSchema,
  adminRoomDeleteSchema,
  adminRoomToggleSchema,
  adminRoomUpdateSchema,
  adminVillaContactPaymentSchema,
  adminVillaIdentitySchema,
  adminVillaPricingPolicySchema,
  buildVillaGalleryStoragePath,
  computeReorderedSortUpdates,
  normalizeInstagramInput,
  validateGalleryImageFile,
  VILLA_GALLERY_BUCKET,
  type AdminFacilityCreateInput,
  type AdminFacilityDeleteInput,
  type AdminFacilityReorderInput,
  type AdminFacilityToggleInput,
  type AdminFacilityUpdateInput,
  type AdminGalleryPhotoIdInput,
  type AdminGalleryReorderInput,
  type AdminGalleryUpdateMetaInput,
  type AdminRoomCreateInput,
  type AdminRoomDeleteInput,
  type AdminRoomToggleInput,
  type AdminRoomUpdateInput,
  type AdminVillaContactPaymentInput,
  type AdminVillaIdentityInput,
  type AdminVillaPricingPolicyInput,
} from "@/features/villa/admin-schemas";
import type {
  AdminVillaFacility,
  AdminVillaGalleryItem,
  AdminVillaRoom,
} from "@/features/villa/admin-types";
import { VILLA_CACHE_TAGS } from "@/features/villa/types";
import {
  isLocalVillaGalleryPath,
  resolveVillaGalleryPublicUrl,
} from "@/features/villa/villa-utils";
import { requireAdminForAction } from "@/lib/auth";
import { normalizeIndonesianPhone } from "@/lib/phone";
import { actionErr, actionOk, type ActionResult } from "@/types/action";

function extractZodFieldErrors(error: z.ZodError): {
  firstMessage: string;
  fieldErrors: Record<string, string[]>;
} {
  const flattened = z.flattenError(error);
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }
  const firstMessage =
    Object.values(fieldErrors)[0]?.[0] ??
    "Mohon periksa kembali data yang dimasukkan.";
  return { firstMessage, fieldErrors };
}

function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function parseFormBoolean(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "on";
}

/**
 * Menggunakan `updateTag` (Next.js 16) untuk kedaluwarsa cache tag segera
 * (read-your-own-writes, tanpa jendela stale-while-revalidate) dipadukan dengan
 * `revalidatePath` agar perubahan langsung terlihat di `/` dan `/galeri`.
 */
function revalidateVillaSettingsCache(options?: {
  includeAdminLayout?: boolean;
}) {
  updateTag(VILLA_CACHE_TAGS.settings);
  revalidatePath("/", "layout");
  revalidatePath("/galeri");
  revalidatePath("/booking");
  revalidatePath("/cek-pesanan");
  if (options?.includeAdminLayout) {
    revalidatePath("/admin", "layout");
  }
  revalidatePath("/admin/pengaturan");
}

function revalidateVillaFacilitiesCache() {
  updateTag(VILLA_CACHE_TAGS.facilities);
  revalidatePath("/");
  revalidatePath("/galeri");
  revalidatePath("/admin/pengaturan");
}

function revalidateVillaGalleryCache() {
  updateTag(VILLA_CACHE_TAGS.gallery);
  revalidatePath("/");
  revalidatePath("/galeri");
  revalidatePath("/booking");
  revalidatePath("/admin/pengaturan");
}

function revalidateVillaRoomsCache() {
  updateTag(VILLA_CACHE_TAGS.rooms);
  revalidatePath("/");
  revalidatePath("/galeri");
  revalidatePath("/booking");
  revalidatePath("/admin/pengaturan");
  revalidatePath("/admin/jadwal");
  revalidatePath("/admin/pemesanan");
}

function mapAdminRoomRow(
  row: {
    id: string;
    slug: string;
    name: string;
    short_description: string;
    description: string;
    weekday_price: number;
    weekend_price: number;
    max_guests: number;
    bed_type: string;
    highlights: string[];
    facilities: string[];
    sort_order: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  },
  units: AdminVillaRoom["units"] = []
): AdminVillaRoom {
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
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    facilities: Array.isArray(row.facilities) ? row.facilities : [],
    units,
    sort_order: Number(row.sort_order),
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// ============================================================================
// Tab 1: Identitas & Deskripsi
// ============================================================================

export async function updateVillaIdentityAction(
  rawInput: AdminVillaIdentityInput
): Promise<ActionResult<{ updated_at: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminVillaIdentitySchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("villa_settings")
      .update({
        name: parsed.data.name,
        tagline: parsed.data.tagline,
        short_description: parsed.data.shortDescription,
        full_description: parsed.data.fullDescription,
        address: parsed.data.address,
        maps_url: parsed.data.mapsUrl || null,
        max_guests: parsed.data.maxGuests,
        bedrooms: parsed.data.bedrooms,
        bathrooms: parsed.data.bathrooms,
      })
      .eq("id", 1)
      .select("updated_at")
      .single();

    if (error || !data) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menyimpan identitas dan deskripsi villa. Silakan coba kembali."
      );
    }

    revalidateVillaSettingsCache({ includeAdminLayout: true });
    return actionOk({ updated_at: data.updated_at });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menyimpan identitas villa."
    );
  }
}

// ============================================================================
// Tab 1b: Tipe Kamar & Tarif (CRUD)
// ============================================================================

export async function createVillaRoomAction(
  rawInput: AdminRoomCreateInput
): Promise<ActionResult<AdminVillaRoom>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminRoomCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("rooms")
      .insert({
        name: parsed.data.name,
        slug: parsed.data.slug,
        short_description: parsed.data.shortDescription,
        description: parsed.data.description,
        weekday_price: parsed.data.weekdayPrice,
        weekend_price: parsed.data.weekendPrice,
        max_guests: parsed.data.maxGuests,
        bed_type: parsed.data.bedType,
        highlights: parsed.data.highlights,
        facilities: parsed.data.facilities,
        sort_order: parsed.data.sortOrder,
        is_active: parsed.data.isActive,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return actionErr(
          "VALIDATION_ERROR",
          "Slug tipe kamar sudah digunakan. Gunakan nama atau slug lain.",
          { slug: ["Slug tipe kamar sudah digunakan."] }
        );
      }
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menambahkan tipe kamar baru. Silakan coba kembali."
      );
    }

    if (!data) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menyimpan tipe kamar baru."
      );
    }

    const requestedNumbers = Array.from(
      new Set(
        (parsed.data.unitNumbers ?? [])
          .map((n) => n.trim())
          .filter(Boolean)
      )
    );
    const seedUnits =
      requestedNumbers.length > 0
        ? requestedNumbers.map((num, idx) => ({
            room_id: data.id,
            unit_number: num,
            unit_label: /^kamar\b/i.test(num) ? num : `Kamar ${num}`,
            sort_order: idx + 1,
            is_active: true,
          }))
        : [
            {
              room_id: data.id,
              unit_number: `${parsed.data.slug.slice(0, 14)}-1`,
              unit_label: `${parsed.data.name} #1`,
              sort_order: 1,
              is_active: true,
            },
          ];

    const { data: insertedUnits } = await guard.supabase
      .from("room_units")
      .insert(seedUnits)
      .select("id, room_id, unit_number, unit_label, sort_order, is_active");

    const mappedUnits = (insertedUnits ?? []).map((u) => ({
      id: u.id,
      room_id: u.room_id,
      unit_number: u.unit_number,
      unit_label: u.unit_label,
      sort_order: Number(u.sort_order),
      is_active: Boolean(u.is_active),
    }));

    revalidateVillaRoomsCache();
    return actionOk(mapAdminRoomRow(data, mappedUnits));
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menambahkan tipe kamar."
    );
  }
}

export async function updateVillaRoomAction(
  rawInput: AdminRoomUpdateInput
): Promise<ActionResult<AdminVillaRoom>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminRoomUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("rooms")
      .update({
        name: parsed.data.name,
        slug: parsed.data.slug,
        short_description: parsed.data.shortDescription,
        description: parsed.data.description,
        weekday_price: parsed.data.weekdayPrice,
        weekend_price: parsed.data.weekendPrice,
        max_guests: parsed.data.maxGuests,
        bed_type: parsed.data.bedType,
        highlights: parsed.data.highlights,
        facilities: parsed.data.facilities,
        sort_order: parsed.data.sortOrder,
        is_active: parsed.data.isActive,
      })
      .eq("id", parsed.data.id)
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
        return actionErr(
          "VALIDATION_ERROR",
          "Slug tipe kamar sudah digunakan oleh tipe kamar lain.",
          { slug: ["Slug tipe kamar sudah digunakan."] }
        );
      }
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memperbarui data tipe kamar. Silakan coba kembali."
      );
    }

    if (!data) {
      return actionErr("NOT_FOUND", "Data tipe kamar tidak ditemukan.");
    }

    const { data: unitRows } = await guard.supabase
      .from("room_units")
      .select("id, room_id, unit_number, unit_label, sort_order, is_active")
      .eq("room_id", data.id)
      .order("sort_order", { ascending: true })
      .order("unit_number", { ascending: true });

    const mappedUnits = (unitRows ?? []).map((u) => ({
      id: u.id,
      room_id: u.room_id,
      unit_number: u.unit_number,
      unit_label: u.unit_label,
      sort_order: Number(u.sort_order),
      is_active: Boolean(u.is_active),
    }));

    revalidateVillaRoomsCache();
    return actionOk(mapAdminRoomRow(data, mappedUnits));
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memperbarui tipe kamar."
    );
  }
}

export async function toggleVillaRoomActiveAction(
  rawInput: AdminRoomToggleInput
): Promise<ActionResult<AdminVillaRoom>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminRoomToggleSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("rooms")
      .update({ is_active: parsed.data.isActive })
      .eq("id", parsed.data.roomId)
      .select("*")
      .maybeSingle();

    if (error) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memperbarui status aktif tipe kamar."
      );
    }

    if (!data) {
      return actionErr("NOT_FOUND", "Data tipe kamar tidak ditemukan.");
    }

    const { data: unitRows } = await guard.supabase
      .from("room_units")
      .select("id, room_id, unit_number, unit_label, sort_order, is_active")
      .eq("room_id", data.id)
      .order("sort_order", { ascending: true })
      .order("unit_number", { ascending: true });

    const mappedUnits = (unitRows ?? []).map((u) => ({
      id: u.id,
      room_id: u.room_id,
      unit_number: u.unit_number,
      unit_label: u.unit_label,
      sort_order: Number(u.sort_order),
      is_active: Boolean(u.is_active),
    }));

    revalidateVillaRoomsCache();
    return actionOk(mapAdminRoomRow(data, mappedUnits));
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memperbarui status tipe kamar."
    );
  }
}

export async function deleteVillaRoomAction(
  rawInput: AdminRoomDeleteInput
): Promise<ActionResult<{ id: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminRoomDeleteSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { error } = await guard.supabase
      .from("rooms")
      .delete()
      .eq("id", parsed.data.roomId);

    if (error) {
      if (error.code === "23503") {
        return actionErr(
          "VALIDATION_ERROR",
          "Tipe kamar ini tidak dapat dihapus karena masih memiliki riwayat pemesanan. Nonaktifkan saja agar tidak tampil di halaman pemesanan."
        );
      }
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menghapus tipe kamar. Silakan coba kembali."
      );
    }

    revalidateVillaRoomsCache();
    return actionOk({ id: parsed.data.roomId });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menghapus tipe kamar."
    );
  }
}

// ============================================================================
// Tab 2: Tarif & Kebijakan
// ============================================================================

export async function updateVillaPricingPolicyAction(
  rawInput: AdminVillaPricingPolicyInput
): Promise<ActionResult<{ updated_at: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminVillaPricingPolicySchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("villa_settings")
      .update({
        weekday_price: parsed.data.weekdayPrice,
        weekend_price: parsed.data.weekendPrice,
        weekend_nights: parsed.data.weekendNights,
        dp_percentage: parsed.data.dpPercentage,
        hold_hours: parsed.data.holdHours,
        max_nights_online: parsed.data.maxNightsOnline,
        check_in_time: parsed.data.checkInTime,
        check_out_time: parsed.data.checkOutTime,
        booking_policy: parsed.data.bookingPolicy,
        cancellation_policy: parsed.data.cancellationPolicy,
      })
      .eq("id", 1)
      .select("updated_at")
      .single();

    if (error || !data) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menyimpan tarif dan kebijakan villa. Silakan coba kembali."
      );
    }

    revalidateVillaSettingsCache();
    return actionOk({ updated_at: data.updated_at });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menyimpan tarif dan kebijakan villa."
    );
  }
}

// ============================================================================
// Tab 3: Fasilitas (CRUD)
// ============================================================================

export async function createVillaFacilityAction(
  rawInput: AdminFacilityCreateInput
): Promise<ActionResult<AdminVillaFacility>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminFacilityCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("villa_facilities")
      .insert({
        name: parsed.data.name,
        icon_name: parsed.data.iconName,
        description: parsed.data.description || null,
        is_featured: parsed.data.isFeatured,
        is_active: parsed.data.isActive,
        sort_order: parsed.data.sortOrder,
      })
      .select("*")
      .single();

    if (error || !data) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menambahkan fasilitas baru. Silakan coba kembali."
      );
    }

    revalidateVillaFacilitiesCache();
    return actionOk({
      id: data.id,
      name: data.name,
      description: data.description,
      icon_name: data.icon_name,
      is_featured: Boolean(data.is_featured),
      sort_order: Number(data.sort_order),
      is_active: Boolean(data.is_active),
      created_at: data.created_at,
      updated_at: data.updated_at,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menambahkan fasilitas."
    );
  }
}

export async function updateVillaFacilityAction(
  rawInput: AdminFacilityUpdateInput
): Promise<ActionResult<AdminVillaFacility>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminFacilityUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("villa_facilities")
      .update({
        name: parsed.data.name,
        icon_name: parsed.data.iconName,
        description: parsed.data.description || null,
        is_featured: parsed.data.isFeatured,
        is_active: parsed.data.isActive,
        sort_order: parsed.data.sortOrder,
      })
      .eq("id", parsed.data.id)
      .select("*")
      .maybeSingle();

    if (error) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memperbarui data fasilitas. Silakan coba kembali."
      );
    }

    if (!data) {
      return actionErr("NOT_FOUND", "Data fasilitas tidak ditemukan.");
    }

    revalidateVillaFacilitiesCache();
    return actionOk({
      id: data.id,
      name: data.name,
      description: data.description,
      icon_name: data.icon_name,
      is_featured: Boolean(data.is_featured),
      sort_order: Number(data.sort_order),
      is_active: Boolean(data.is_active),
      created_at: data.created_at,
      updated_at: data.updated_at,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memperbarui data fasilitas."
    );
  }
}

export async function toggleVillaFacilityFlagAction(
  rawInput: AdminFacilityToggleInput
): Promise<ActionResult<AdminVillaFacility>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminFacilityToggleSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const updatePayload =
      parsed.data.field === "is_featured"
        ? { is_featured: parsed.data.value }
        : { is_active: parsed.data.value };

    const { data, error } = await guard.supabase
      .from("villa_facilities")
      .update(updatePayload)
      .eq("id", parsed.data.facilityId)
      .select("*")
      .maybeSingle();

    if (error) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memperbarui status fasilitas. Silakan coba kembali."
      );
    }

    if (!data) {
      return actionErr("NOT_FOUND", "Data fasilitas tidak ditemukan.");
    }

    revalidateVillaFacilitiesCache();
    return actionOk({
      id: data.id,
      name: data.name,
      description: data.description,
      icon_name: data.icon_name,
      is_featured: Boolean(data.is_featured),
      sort_order: Number(data.sort_order),
      is_active: Boolean(data.is_active),
      created_at: data.created_at,
      updated_at: data.updated_at,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memperbarui status fasilitas."
    );
  }
}

export async function reorderVillaFacilityAction(
  rawInput: AdminFacilityReorderInput
): Promise<ActionResult<{ changed: boolean }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminFacilityReorderSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data: rows, error: listError } = await guard.supabase
      .from("villa_facilities")
      .select("id, sort_order")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (listError) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memuat urutan fasilitas saat ini."
      );
    }

    const items = (rows ?? []).map((row) => ({
      id: row.id,
      sort_order: Number(row.sort_order),
    }));

    const updates = computeReorderedSortUpdates(
      items,
      parsed.data.facilityId,
      parsed.data.direction
    );

    if (updates.length === 0) {
      return actionOk({ changed: false });
    }

    const updateResults = await Promise.all(
      updates.map((entry) =>
        guard.supabase
          .from("villa_facilities")
          .update({ sort_order: entry.sort_order })
          .eq("id", entry.id)
      )
    );

    if (updateResults.some((result) => result.error)) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal mengubah urutan fasilitas. Silakan muat ulang halaman."
      );
    }

    revalidateVillaFacilitiesCache();
    return actionOk({ changed: true });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat mengubah urutan fasilitas."
    );
  }
}

export async function deleteVillaFacilityAction(
  rawInput: AdminFacilityDeleteInput
): Promise<ActionResult<{ id: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminFacilityDeleteSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { error } = await guard.supabase
      .from("villa_facilities")
      .delete()
      .eq("id", parsed.data.facilityId);

    if (error) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menghapus fasilitas. Silakan coba kembali."
      );
    }

    revalidateVillaFacilitiesCache();
    return actionOk({ id: parsed.data.facilityId });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menghapus fasilitas."
    );
  }
}

// ============================================================================
// Tab 4: Galeri Foto (Bucket publik `villa-gallery` + tabel `villa_gallery`)
// ============================================================================

export async function uploadVillaGalleryPhotoAction(
  formData: FormData
): Promise<ActionResult<AdminVillaGalleryItem>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const rawFields = {
    category: readFormString(formData, "category"),
    altText: readFormString(formData, "altText"),
    caption: readFormString(formData, "caption"),
    roomId: readFormString(formData, "roomId"),
    isCover: parseFormBoolean(readFormString(formData, "isCover")),
  };

  const parsed = adminGalleryUploadFieldsSchema.safeParse(rawFields);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  const rawFile = formData.get("photoFile");
  if (!(rawFile instanceof File)) {
    return actionErr("UPLOAD_ERROR", "Silakan pilih file foto terlebih dahulu.", {
      photoFile: ["Silakan pilih file foto terlebih dahulu."],
    });
  }

  let fileBytes: Uint8Array;
  try {
    fileBytes = new Uint8Array(await rawFile.arrayBuffer());
  } catch {
    return actionErr(
      "UPLOAD_ERROR",
      "Berkas foto tidak dapat dibaca. Silakan pilih file kembali.",
      { photoFile: ["Berkas foto tidak dapat dibaca."] }
    );
  }

  const fileCheck = validateGalleryImageFile({
    fileName: rawFile.name,
    mimeType: rawFile.type,
    size: rawFile.size,
    bytes: fileBytes,
  });

  if (!fileCheck.ok) {
    return actionErr("UPLOAD_ERROR", fileCheck.message, {
      photoFile: [fileCheck.message],
    });
  }

  let uploadedStoragePath: string | null = null;
  let clearedCoverId: string | null = null;

  const rollbackUpload = async () => {
    if (uploadedStoragePath) {
      const pathToRemove = uploadedStoragePath;
      uploadedStoragePath = null;
      try {
        await guard.supabase.storage
          .from(VILLA_GALLERY_BUCKET)
          .remove([pathToRemove]);
      } catch {
        // Abaikan error pembersihan sekunder
      }
    }

    if (clearedCoverId) {
      const previousCoverId = clearedCoverId;
      clearedCoverId = null;
      try {
        await guard.supabase
          .from("villa_gallery")
          .update({ is_cover: true })
          .eq("id", previousCoverId);
      } catch {
        // Abaikan error pemulihan sekunder
      }
    }
  };

  try {
    const { data: existingRows, error: listError } = await guard.supabase
      .from("villa_gallery")
      .select("id, sort_order, is_cover")
      .order("sort_order", { ascending: false });

    if (listError) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memeriksa daftar galeri saat ini. Silakan coba kembali."
      );
    }

    const maxSortOrder = (existingRows ?? []).reduce(
      (max, row) => Math.max(max, Number(row.sort_order)),
      0
    );
    const nextSortOrder = maxSortOrder + 1;
    const currentCoverRow = (existingRows ?? []).find((row) => row.is_cover);

    // 1. Unggah file gambar tervalidasi ke bucket publik `villa-gallery`
    const storagePath = buildVillaGalleryStoragePath(fileCheck.extension);
    const { error: uploadError } = await guard.supabase.storage
      .from(VILLA_GALLERY_BUCKET)
      .upload(storagePath, fileBytes, {
        contentType: fileCheck.mimeType,
        upsert: false,
        cacheControl: "31536000",
      });

    if (uploadError) {
      return actionErr(
        "UPLOAD_ERROR",
        "Gagal mengunggah foto ke penyimpanan galeri. Pastikan ukuran maksimal 5 MB dan coba kembali."
      );
    }

    uploadedStoragePath = storagePath;

    // 2. Hormati unique partial index `villa_gallery_single_cover_idx`:
    //    kosongkan sampul lama terlebih dahulu sebelum menyimpan sampul baru.
    if (parsed.data.isCover && currentCoverRow) {
      const { error: clearCoverError } = await guard.supabase
        .from("villa_gallery")
        .update({ is_cover: false })
        .eq("id", currentCoverRow.id);

      if (clearCoverError) {
        await rollbackUpload();
        return actionErr(
          "INTERNAL_ERROR",
          "Gagal memperbarui foto sampul sebelumnya. Unggahan dibatalkan dengan aman."
        );
      }

      clearedCoverId = currentCoverRow.id;
    }

    // 3. Simpan metadata foto ke tabel `villa_gallery`
    const { data: inserted, error: insertError } = await guard.supabase
      .from("villa_gallery")
      .insert({
        storage_path: storagePath,
        category: parsed.data.category,
        alt_text: parsed.data.altText,
        caption: parsed.data.caption || null,
        room_id: parsed.data.roomId || null,
        is_cover: parsed.data.isCover,
        sort_order: nextSortOrder,
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      await rollbackUpload();
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menyimpan metadata foto ke database. File unggahan telah dibersihkan secara otomatis."
      );
    }

    // Sudah berhasil tercatat di DB — tidak perlu rollback
    uploadedStoragePath = null;
    clearedCoverId = null;

    const { data: urlData } = guard.supabase.storage
      .from(VILLA_GALLERY_BUCKET)
      .getPublicUrl(inserted.storage_path);

    revalidateVillaGalleryCache();

    return actionOk({
      id: inserted.id,
      storage_path: inserted.storage_path,
      public_url: urlData.publicUrl,
      category: inserted.category,
      caption: inserted.caption,
      alt_text: inserted.alt_text,
      is_cover: Boolean(inserted.is_cover),
      sort_order: Number(inserted.sort_order),
      room_id: inserted.room_id ?? null,
      created_at: inserted.created_at,
    });
  } catch {
    await rollbackUpload();
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat mengunggah foto galeri. Silakan coba kembali."
    );
  }
}

export async function updateVillaGalleryPhotoAction(
  rawInput: AdminGalleryUpdateMetaInput
): Promise<ActionResult<AdminVillaGalleryItem>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminGalleryUpdateMetaSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("villa_gallery")
      .update({
        category: parsed.data.category,
        alt_text: parsed.data.altText,
        caption: parsed.data.caption || null,
        room_id: parsed.data.roomId || null,
      })
      .eq("id", parsed.data.photoId)
      .select("*")
      .maybeSingle();

    if (error) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memperbarui informasi foto. Silakan coba kembali."
      );
    }

    if (!data) {
      return actionErr("NOT_FOUND", "Foto galeri tidak ditemukan.");
    }

    const publicUrl =
      resolveVillaGalleryPublicUrl(data.storage_path, (cleanPath) => {
        const { data: urlData } = guard.supabase.storage
          .from(VILLA_GALLERY_BUCKET)
          .getPublicUrl(cleanPath);
        return urlData.publicUrl;
      }) ?? "";

    revalidateVillaGalleryCache();

    return actionOk({
      id: data.id,
      storage_path: data.storage_path,
      public_url: publicUrl,
      category: data.category,
      caption: data.caption,
      alt_text: data.alt_text,
      is_cover: Boolean(data.is_cover),
      sort_order: Number(data.sort_order),
      room_id: data.room_id ?? null,
      created_at: data.created_at,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat memperbarui informasi foto."
    );
  }
}

export async function setVillaGalleryCoverAction(
  rawInput: AdminGalleryPhotoIdInput
): Promise<ActionResult<{ id: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminGalleryPhotoIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const [
      { data: targetPhoto, error: fetchError },
      { data: currentCover },
    ] = await Promise.all([
      guard.supabase
        .from("villa_gallery")
        .select("id, is_cover")
        .eq("id", parsed.data.photoId)
        .maybeSingle(),
      guard.supabase
        .from("villa_gallery")
        .select("id")
        .eq("is_cover", true)
        .maybeSingle(),
    ]);

    if (fetchError) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memeriksa foto yang dipilih. Silakan coba kembali."
      );
    }

    if (!targetPhoto) {
      return actionErr("NOT_FOUND", "Foto galeri tidak ditemukan.");
    }

    if (targetPhoto.is_cover) {
      revalidateVillaGalleryCache();
      return actionOk({ id: targetPhoto.id });
    }

    // Langkah 1: Lepaskan sampul lama agar aman terhadap `villa_gallery_single_cover_idx`
    const { error: clearError } = await guard.supabase
      .from("villa_gallery")
      .update({ is_cover: false })
      .eq("is_cover", true);

    if (clearError) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal mengganti foto sampul utama. Silakan coba kembali."
      );
    }

    // Langkah 2: Tetapkan foto baru sebagai sampul utama
    const { error: setError } = await guard.supabase
      .from("villa_gallery")
      .update({ is_cover: true })
      .eq("id", targetPhoto.id);

    if (setError) {
      if (currentCover?.id) {
        await guard.supabase
          .from("villa_gallery")
          .update({ is_cover: true })
          .eq("id", currentCover.id);
      }
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menetapkan foto sampul baru. Sampul sebelumnya tetap dipertahankan."
      );
    }

    revalidateVillaGalleryCache();
    return actionOk({ id: targetPhoto.id });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menetapkan foto sampul utama."
    );
  }
}

export async function reorderVillaGalleryPhotoAction(
  rawInput: AdminGalleryReorderInput
): Promise<ActionResult<{ changed: boolean }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminGalleryReorderSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data: rows, error: listError } = await guard.supabase
      .from("villa_gallery")
      .select("id, sort_order")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (listError) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memuat urutan foto galeri saat ini."
      );
    }

    const items = (rows ?? []).map((row) => ({
      id: row.id,
      sort_order: Number(row.sort_order),
    }));

    const updates = computeReorderedSortUpdates(
      items,
      parsed.data.photoId,
      parsed.data.direction
    );

    if (updates.length === 0) {
      return actionOk({ changed: false });
    }

    const updateResults = await Promise.all(
      updates.map((entry) =>
        guard.supabase
          .from("villa_gallery")
          .update({ sort_order: entry.sort_order })
          .eq("id", entry.id)
      )
    );

    if (updateResults.some((result) => result.error)) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal mengubah urutan foto galeri. Silakan muat ulang halaman."
      );
    }

    revalidateVillaGalleryCache();
    return actionOk({ changed: true });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat mengubah urutan foto galeri."
    );
  }
}

export async function deleteVillaGalleryPhotoAction(
  rawInput: AdminGalleryPhotoIdInput
): Promise<ActionResult<{ id: string; storage_path: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminGalleryPhotoIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data: photoRow, error: fetchError } = await guard.supabase
      .from("villa_gallery")
      .select("id, storage_path")
      .eq("id", parsed.data.photoId)
      .maybeSingle();

    if (fetchError) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal memeriksa foto yang akan dihapus."
      );
    }

    if (!photoRow) {
      return actionErr("NOT_FOUND", "Foto galeri tidak ditemukan.");
    }

    const { error: deleteRowError } = await guard.supabase
      .from("villa_gallery")
      .delete()
      .eq("id", photoRow.id);

    if (deleteRowError) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menghapus data foto dari galeri. Silakan coba kembali."
      );
    }

    const rawPath = photoRow.storage_path.trim();
    if (rawPath && !isLocalVillaGalleryPath(rawPath)) {
      const cleanPath = rawPath.replace(/^\/+/, "");
      if (cleanPath) {
        await guard.supabase.storage
          .from(VILLA_GALLERY_BUCKET)
          .remove([cleanPath]);
      }
    }

    revalidateVillaGalleryCache();
    return actionOk({
      id: photoRow.id,
      storage_path: rawPath,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menghapus foto galeri."
    );
  }
}

// ============================================================================
// Tab 5: Rekening & Kontak
// ============================================================================

export async function updateVillaContactPaymentAction(
  rawInput: AdminVillaContactPaymentInput
): Promise<ActionResult<{ updated_at: string; whatsapp_number: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminVillaContactPaymentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  const normalizedWhatsapp = normalizeIndonesianPhone(
    parsed.data.whatsappNumber
  );
  if (!normalizedWhatsapp) {
    return actionErr(
      "VALIDATION_ERROR",
      "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).",
      {
        whatsappNumber: [
          "Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).",
        ],
      }
    );
  }

  const normalizedInstagram = parsed.data.instagramHandle
    ? normalizeInstagramInput(parsed.data.instagramHandle)
    : null;

  try {
    const { data, error } = await guard.supabase
      .from("villa_settings")
      .update({
        bank_name: parsed.data.bankName,
        bank_account_number: parsed.data.bankAccountNumber,
        bank_account_holder: parsed.data.bankAccountHolder,
        payment_notes: parsed.data.paymentNotes || null,
        whatsapp_number: normalizedWhatsapp,
        contact_email: parsed.data.contactEmail || null,
        instagram_handle: normalizedInstagram,
      })
      .eq("id", 1)
      .select("updated_at")
      .single();

    if (error || !data) {
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menyimpan informasi rekening dan kontak. Silakan coba kembali."
      );
    }

    revalidateVillaSettingsCache();
    return actionOk({
      updated_at: data.updated_at,
      whatsapp_number: normalizedWhatsapp,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menyimpan informasi rekening dan kontak."
    );
  }
}
