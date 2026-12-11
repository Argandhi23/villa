import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { getTodayJakartaIso } from "@/lib/format";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { addDaysIso } from "@/features/availability/calendar-utils";
import {
  getCachedBookingVillaSettings,
  getPublicVillaGallery,
  getPublicVillaRooms,
  getPublicVillaSettings,
} from "@/features/villa/queries";
import { resolveHeroAndPreviewPhotos } from "@/features/villa/villa-utils";
import type {
  BookingPageInitialData,
  PublicAvailabilityData,
  PublicSpecialRate,
  PublicVillaBookingSettings,
  UnavailableDateEntry,
  UnavailableReason,
  VillaCoverPhoto,
} from "@/features/availability/types";

const AVAILABILITY_WINDOW_DAYS = 365; // get_public_availability mendukung maks 366 hari [p_from, p_from + 365]

function normalizeReasonType(raw: string): UnavailableReason {
  return raw === "blocked" ? "blocked" : "booked";
}

function getTodayIsoInTimeZone(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback ke Asia/Jakarta
  }
  return getTodayJakartaIso();
}

/**
 * Mengambil data ketersediaan segar (dynamic, no stale cache) dari RPC
 * `get_public_availability(p_from, p_to)` dan tabel `special_rates`.
 * Memakai server client anon/SSR agar RLS publik tetap aktif.
 */
export async function getFreshPublicAvailability(
  timeZone?: string,
  roomId?: string
): Promise<PublicAvailabilityData> {
  noStore();

  const [supabase, cachedSettings] = await Promise.all([
    createServerSupabaseClient(),
    timeZone?.trim() ? Promise.resolve(null) : getPublicVillaSettings(),
  ]);

  const resolvedTimeZone =
    timeZone?.trim() || cachedSettings?.timezone?.trim() || "Asia/Jakarta";

  const todayIso = getTodayIsoInTimeZone(resolvedTimeZone);
  const rangeFrom = todayIso;
  const rangeTo = addDaysIso(todayIso, AVAILABILITY_WINDOW_DAYS);

  const [availabilityRes, specialRatesRes] = await Promise.all([
    supabase.rpc("get_public_availability", {
      p_from: rangeFrom,
      p_to: rangeTo,
      ...(roomId ? { p_room_id: roomId } : {}),
    }),
    supabase
      .from("special_rates")
      .select("room_id, rate_date, nightly_price, label")
      .gte("rate_date", rangeFrom)
      .lte("rate_date", rangeTo)
      .order("rate_date", { ascending: true }),
  ]);

  if (availabilityRes.error) {
    throw new Error(
      `Gagal memuat ketersediaan jadwal villa: ${availabilityRes.error.message}`
    );
  }

  if (specialRatesRes.error) {
    throw new Error(
      `Gagal memuat data tarif tanggal khusus: ${specialRatesRes.error.message}`
    );
  }

  const unavailableDates: UnavailableDateEntry[] = (
    availabilityRes.data ?? []
  ).map((row) => ({
    date: row.unavailable_date,
    reason: normalizeReasonType(row.reason_type),
  }));

  const specialRates: PublicSpecialRate[] = (specialRatesRes.data ?? []).map(
    (row) => ({
      room_id: row.room_id ?? null,
      rate_date: row.rate_date,
      nightly_price: Number(row.nightly_price),
      label: row.label,
    })
  );

  return {
    todayIso,
    rangeFrom,
    rangeTo,
    unavailableDates,
    specialRates,
  };
}

function groupRoomAvailability(
  rows: ReadonlyArray<{
    room_id: string;
    unavailable_date: string;
    reason_type: string;
  }>,
  roomIds: readonly string[]
): Record<string, UnavailableDateEntry[]> {
  const map: Record<string, UnavailableDateEntry[]> = {};
  for (const id of roomIds) {
    map[id] = [];
  }
  for (const row of rows) {
    if (!map[row.room_id]) {
      map[row.room_id] = [];
    }
    map[row.room_id].push({
      date: row.unavailable_date,
      reason: normalizeReasonType(row.reason_type),
    });
  }
  return map;
}

/**
 * Mengambil seluruh data untuk halaman `/booking` dalam satu paralel fetch:
 * `villa_settings`, `rooms`, & galeri dari `unstable_cache` (0 ms), sedangkan
 * `get_all_rooms_public_availability` & `special_rates` selalu segar dari DB.
 */
export async function getBookingPageInitialData(): Promise<BookingPageInitialData> {
  noStore();

  const supabase = await createServerSupabaseClient();
  const todayJakarta = getTodayJakartaIso();
  const rangeFrom = todayJakarta;
  const rangeTo = addDaysIso(todayJakarta, AVAILABILITY_WINDOW_DAYS);

  const [
    cachedSettings,
    cachedRooms,
    cachedGallery,
    allRoomsAvailRes,
    specialRatesRes,
  ] = await Promise.all([
    getCachedBookingVillaSettings(),
    getPublicVillaRooms(),
    getPublicVillaGallery(),
    supabase.rpc("get_all_rooms_public_availability", {
      p_from: rangeFrom,
      p_to: rangeTo,
    }),
    supabase
      .from("special_rates")
      .select("room_id, rate_date, nightly_price, label")
      .gte("rate_date", rangeFrom)
      .lte("rate_date", rangeTo)
      .order("rate_date", { ascending: true }),
  ]);

  if (!cachedSettings) {
    throw new Error("Pengaturan Villa belum tersedia.");
  }

  if (allRoomsAvailRes.error) {
    throw new Error(
      `Gagal memuat ketersediaan jadwal kamar: ${allRoomsAvailRes.error.message}`
    );
  }

  if (specialRatesRes.error) {
    throw new Error(
      `Gagal memuat tarif tanggal khusus: ${specialRatesRes.error.message}`
    );
  }

  const resolvedTodayIso = getTodayIsoInTimeZone(
    cachedSettings.timezone || "Asia/Jakarta"
  );

  let finalRangeFrom = rangeFrom;
  let finalRangeTo = rangeTo;
  let rawAvailRows = allRoomsAvailRes.data ?? [];
  let specialRates: PublicSpecialRate[] = (specialRatesRes.data ?? []).map(
    (row) => ({
      room_id: row.room_id ?? null,
      rate_date: row.rate_date,
      nightly_price: Number(row.nightly_price),
      label: row.label,
    })
  );

  if (resolvedTodayIso !== todayJakarta) {
    finalRangeFrom = resolvedTodayIso;
    finalRangeTo = addDaysIso(resolvedTodayIso, AVAILABILITY_WINDOW_DAYS);
    const [freshAvailRes, freshRatesRes] = await Promise.all([
      supabase.rpc("get_all_rooms_public_availability", {
        p_from: finalRangeFrom,
        p_to: finalRangeTo,
      }),
      supabase
        .from("special_rates")
        .select("room_id, rate_date, nightly_price, label")
        .gte("rate_date", finalRangeFrom)
        .lte("rate_date", finalRangeTo)
        .order("rate_date", { ascending: true }),
    ]);

    if (!freshAvailRes.error) {
      rawAvailRows = freshAvailRes.data ?? [];
    }
    if (!freshRatesRes.error) {
      specialRates = (freshRatesRes.data ?? []).map((row) => ({
        room_id: row.room_id ?? null,
        rate_date: row.rate_date,
        nightly_price: Number(row.nightly_price),
        label: row.label,
      }));
    }
  }

  const roomIds = cachedRooms.map((room) => room.id);
  const unavailableByRoomId = groupRoomAvailability(rawAvailRows, roomIds);
  const firstRoomId = cachedRooms[0]?.id;
  const unavailableDates = firstRoomId
    ? (unavailableByRoomId[firstRoomId] ?? [])
    : [];

  const settings: PublicVillaBookingSettings = {
    name: cachedSettings.name,
    tagline: cachedSettings.tagline,
    address: cachedSettings.address,
    maps_url: cachedSettings.maps_url,
    max_guests: cachedSettings.max_guests,
    bedrooms: cachedSettings.bedrooms,
    bathrooms: cachedSettings.bathrooms,
    check_in_time: cachedSettings.check_in_time,
    check_out_time: cachedSettings.check_out_time,
    timezone: cachedSettings.timezone,
    weekday_price: cachedSettings.weekday_price,
    weekend_price: cachedSettings.weekend_price,
    weekend_nights: cachedSettings.weekend_nights,
    dp_percentage: cachedSettings.dp_percentage,
    hold_hours: cachedSettings.hold_hours,
    max_nights_online: cachedSettings.max_nights_online,
    bank_name: cachedSettings.bank_name,
    bank_account_number: cachedSettings.bank_account_number,
    bank_account_holder: cachedSettings.bank_account_holder,
    payment_notes: cachedSettings.payment_notes,
    whatsapp_number: cachedSettings.whatsapp_number,
    booking_policy: cachedSettings.booking_policy,
    cancellation_policy: cachedSettings.cancellation_policy,
  };

  const { coverPhoto: cachedCover } = resolveHeroAndPreviewPhotos(
    cachedGallery,
    1
  );
  const coverPhoto: VillaCoverPhoto | null = cachedCover
    ? {
        storage_path: cachedCover.storage_path,
        public_url: cachedCover.public_url,
        alt_text: cachedCover.alt_text || settings.name,
      }
    : null;

  return {
    todayIso: resolvedTodayIso,
    rangeFrom: finalRangeFrom,
    rangeTo: finalRangeTo,
    unavailableDates,
    unavailableByRoomId,
    specialRates,
    settings,
    rooms: cachedRooms,
    gallery: cachedGallery,
    coverPhoto,
  };
}
