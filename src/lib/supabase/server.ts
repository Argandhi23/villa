import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Konfigurasi Supabase server belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY telah diisi."
    );
  }

  return { url, key };
}

/**
 * Server Supabase client berbasis cookie sesi (@supabase/ssr) untuk
 * Server Components, Server Actions Admin, dan Route Handlers.
 * Di-deduplikasi per-request via `React.cache()` dan selalu mewarisi
 * RLS PostgreSQL penuh (termasuk verifikasi `private.is_admin()`).
 */
export const createServerSupabaseClient = cache(async () => {
  const cookieStore = await cookies();
  const { url, key } = getPublicSupabaseConfig();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Pemanggilan dari Server Component tidak dapat menulis cookie secara langsung;
          // penyegaran sesi ditangani oleh proxy/middleware.
        }
      },
    },
  });
});
