import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

function getAdminSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "Konfigurasi Supabase server-only belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY telah diisi."
    );
  }

  return { url, secretKey };
}

/**
 * Strictly server-only Supabase client dengan hak service_role / secret key.
 *
 * HANYA boleh dipanggil di dalam Server Actions publik yang sudah divalidasi ketat
 * (Zod + honeypot + rate limit):
 * - createGuestBookingAction
 * - lookupGuestBookingAction
 * - uploadGuestProofAction
 *
 * DILARANG dipakai untuk query/mutasi operasional rutin panel /admin/*
 * (gunakan src/lib/supabase/server.ts agar RLS Admin selalu aktif).
 */
export function createAdminSupabaseClient() {
  const { url, secretKey } = getAdminSupabaseConfig();

  return createClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
