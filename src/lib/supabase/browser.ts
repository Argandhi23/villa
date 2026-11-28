import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Konfigurasi Supabase publik belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY telah diisi."
    );
  }

  return { url, key };
}

/**
 * Browser Supabase client untuk Client Components (mis. halaman login Admin).
 * Hanya memakai publishable key publik dan tidak boleh dipakai query langsung
 * ke tabel sensitif (bookings, customers, payments) dari sisi publik.
 */
export function createBrowserSupabaseClient() {
  const { url, key } = getPublicSupabaseConfig();
  return createBrowserClient<Database>(url, key);
}
