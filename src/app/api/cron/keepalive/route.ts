import { NextResponse, type NextRequest } from "next/server";
import { getTodayJakartaIso } from "@/lib/format";
import { verifyBearerTokenTimingSafe } from "@/lib/security";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

/**
 * GET /api/cron/keepalive
 *
 * Endpoint pemeliharaan & anti-pause untuk Supabase Free Tier (mencegah auto-pause
 * 7 hari inaktivitas melalui trafik PostgREST/RPC ringan yang terautentikasi).
 *
 * Keamanan:
 * - Fail-closed: wajib menyertakan `Authorization: Bearer <CRON_SECRET>` (>= 16 karakter)
 *   yang diverifikasi secara constant-time (`crypto.timingSafeEqual`).
 * - Tidak pernah mengembalikan PII, isi tabel, atau detail error database mentah.
 */
export async function GET(request: NextRequest) {
  const isAuthorized = verifyBearerTokenTimingSafe(
    request.headers.get("authorization"),
    process.env.CRON_SECRET
  );

  if (!isAuthorized) {
    return NextResponse.json(
      {
        ok: false,
        code: "UNAUTHORIZED",
        message: "Akses ditolak.",
      },
      {
        status: 401,
        headers: NO_STORE_HEADERS,
      }
    );
  }

  try {
    const supabase = createAdminSupabaseClient();
    const todayIso = getTodayJakartaIso();

    // 1. Ping ringan 1 baris terindeks (PK) untuk menjaga aktivitas PostgREST/Postgres
    // 2. Pemicu aman lazy hold expiry (0 beban tulis bila tidak ada hold kedaluwarsa)
    const [settingsRes, availabilityRes] = await Promise.all([
      supabase
        .from("villa_settings")
        .select("id")
        .eq("id", 1)
        .maybeSingle(),
      supabase.rpc("get_public_availability", {
        p_from: todayIso,
        p_to: todayIso,
      }),
    ]);

    if (settingsRes.error || availabilityRes.error) {
      return NextResponse.json(
        {
          ok: false,
          code: "DB_UNAVAILABLE",
          message: "Pemeriksaan kesehatan database gagal.",
        },
        {
          status: 503,
          headers: NO_STORE_HEADERS,
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        status: "healthy",
        checkedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: NO_STORE_HEADERS,
      }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "INTERNAL_ERROR",
        message: "Gagal menjalankan pemeriksaan kesehatan.",
      },
      {
        status: 500,
        headers: NO_STORE_HEADERS,
      }
    );
  }
}
