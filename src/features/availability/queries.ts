import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { getTodayJakartaIso } from "@/lib/format";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { addDaysIso } from "@/features/availability/calendar-utils";
import { resolveVillaGalleryPublicUrl } from "@/features/villa/villa-utils";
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
  timeZone?: string
): Promise<PublicAvailabilityData> {
  noStore();

  const supabase = await createServerSupabaseClient();
  let resolvedTimeZone = timeZone?.trim();
  if (!resolvedTimeZone) {
    const { data: tzRow } = await supabase
      .from("villa_settings")
      .select("timezone")
      .eq("id", 1)
      .maybeSingle();
    resolvedTimeZone = tzRow?.timezone?.trim() || "Asia/Jakarta";
  }

  const todayIso = getTodayIsoInTimeZone(resolvedTimeZone);
  const rangeFrom = todayIso;
  const rangeTo = addDaysIso(todayIso, AVAILABILITY_WINDOW_DAYS);

  const [availabilityRes, specialRatesRes] = await Promise.all([
    supabase.rpc("get_public_availability", {
      p_from: rangeFrom,
      p_to: rangeTo,
    }),
    supabase
      .from("special_rates")
      .select("rate_date, nightly_price, label")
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

/**
 * Mengambil seluruh data segar untuk halaman `/booking` dalam satu paralel fetch:
 * `villa_settings`, `get_public_availability`, `special_rates`, dan foto sampul `villa_gallery`.
 */
export async function getBookingPageInitialData(): Promise<BookingPageInitialData> {
  noStore();

  const supabase = await createServerSupabaseClient();
  const todayJakarta = getTodayJakartaIso();
  const rangeFrom = todayJakarta;
  const rangeTo = addDaysIso(todayJakarta, AVAILABILITY_WINDOW_DAYS);

  const [settingsRes, availabilityRes, specialRatesRes, coverRes] =
    await Promise.all([
      supabase
        .from("villa_settings")
        .select(
          "name, tagline, address, maps_url, max_guests, bedrooms, bathrooms, check_in_time, check_out_time, timezone, weekday_price, weekend_price, weekend_nights, dp_percentage, hold_hours, max_nights_online, bank_name, bank_account_number, bank_account_holder, payment_notes, whatsapp_number, booking_policy, cancellation_policy"
        )
        .eq("id", 1)
        .single(),
      supabase.rpc("get_public_availability", {
        p_from: rangeFrom,
        p_to: rangeTo,
      }),
      supabase
        .from("special_rates")
        .select("rate_date, nightly_price, label")
        .gte("rate_date", rangeFrom)
        .lte("rate_date", rangeTo)
        .order("rate_date", { ascending: true }),
      supabase
        .from("villa_gallery")
        .select("storage_path, alt_text, is_cover, sort_order")
        .order("is_cover", { ascending: false })
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle(),
    ]);

  if (settingsRes.error || !settingsRes.data) {
    throw new Error("Pengaturan Villa belum tersedia.");
  }

  if (availabilityRes.error) {
    throw new Error(
      `Gagal memuat ketersediaan jadwal villa: ${availabilityRes.error.message}`
    );
  }

  if (specialRatesRes.error) {
    throw new Error(
      `Gagal memuat tarif tanggal khusus: ${specialRatesRes.error.message}`
    );
  }

  const rawSettings = settingsRes.data;
  const resolvedTodayIso = getTodayIsoInTimeZone(
    rawSettings.timezone || "Asia/Jakarta"
  );

  // Jika timezone pengaturan berbeda hari dari Asia/Jakarta (kasus sangat jarang),
  // lakukan fetch ulang window dengan tanggal mulai yang persis.
  let finalRangeFrom = rangeFrom;
  let finalRangeTo = rangeTo;
  let unavailableDates: UnavailableDateEntry[] = (
    availabilityRes.data ?? []
  ).map((row) => ({
    date: row.unavailable_date,
    reason: normalizeReasonType(row.reason_type),
  }));
  let specialRates: PublicSpecialRate[] = (specialRatesRes.data ?? []).map(
    (row) => ({
      rate_date: row.rate_date,
      nightly_price: Number(row.nightly_price),
      label: row.label,
    })
  );

  if (resolvedTodayIso !== todayJakarta) {
    const fresh = await getFreshPublicAvailability(rawSettings.timezone);
    finalRangeFrom = fresh.rangeFrom;
    finalRangeTo = fresh.rangeTo;
    unavailableDates = fresh.unavailableDates;
    specialRates = fresh.specialRates;
  }

  const settings: PublicVillaBookingSettings = {
    name: rawSettings.name,
    tagline: rawSettings.tagline,
    address: rawSettings.address,
    maps_url: rawSettings.maps_url,
    max_guests: Number(rawSettings.max_guests),
    bedrooms: Number(rawSettings.bedrooms),
    bathrooms: Number(rawSettings.bathrooms),
    check_in_time: rawSettings.check_in_time,
    check_out_time: rawSettings.check_out_time,
    timezone: rawSettings.timezone,
    weekday_price: Number(rawSettings.weekday_price),
    weekend_price: Number(rawSettings.weekend_price),
    weekend_nights: (rawSettings.weekend_nights ?? [5, 6]).map(Number),
    dp_percentage: Number(rawSettings.dp_percentage),
    hold_hours: Number(rawSettings.hold_hours),
    max_nights_online: Number(rawSettings.max_nights_online),
    bank_name: rawSettings.bank_name,
    bank_account_number: rawSettings.bank_account_number,
    bank_account_holder: rawSettings.bank_account_holder,
    payment_notes: rawSettings.payment_notes,
    whatsapp_number: rawSettings.whatsapp_number,
    booking_policy: rawSettings.booking_policy,
    cancellation_policy: rawSettings.cancellation_policy,
  };

  let coverPhoto: VillaCoverPhoto | null = null;
  if (!coverRes.error && coverRes.data?.storage_path) {
    const publicUrl = resolveVillaGalleryPublicUrl(
      coverRes.data.storage_path,
      (cleanPath) => {
        const { data: publicUrlData } = supabase.storage
          .from("villa-gallery")
          .getPublicUrl(cleanPath);
        return publicUrlData?.publicUrl;
      }
    );

    if (publicUrl) {
      coverPhoto = {
        storage_path: coverRes.data.storage_path,
        public_url: publicUrl,
        alt_text: coverRes.data.alt_text || settings.name,
      };
    }
  }

  return {
    todayIso: resolvedTodayIso,
    rangeFrom: finalRangeFrom,
    rangeTo: finalRangeTo,
    unavailableDates,
    specialRates,
    settings,
    coverPhoto,
  };
}
