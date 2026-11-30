import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeAdminRedirectPath } from "@/lib/admin-redirect";
import { verifySupabaseSessionClaims } from "@/lib/supabase/jwks";
import type { Database } from "@/types/database";

function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Konfigurasi Supabase proxy belum lengkap. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY telah diisi."
    );
  }

  return { url, key };
}

function isAdminLoginPath(pathname: string): boolean {
  return pathname === "/admin/login" || pathname.startsWith("/admin/login/");
}

function copyResponseCookies(
  source: NextResponse,
  target: NextResponse
): NextResponse {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  return target;
}

/**
 * Next.js 16 Proxy Guard untuk seluruh rute `/admin/*` dan `/api/admin/*`.
 *
 * Optimasi performa tanpa menurunkan keamanan (defense-in-depth):
 * 1. Menyegarkan token sesi `@supabase/ssr` & memverifikasi JWT secara kriptografis
 *    lokal lewat ES256 JWKS `getClaims()` (< 1 ms, tanpa round-trip ke Auth server).
 * 2. Menolak request tanpa sesi langsung di proxy (0 query DB).
 * 3. Memeriksa `public.admin_users` langsung pada `/api/admin/*` dan `/admin/login`,
 *    sementara halaman `/admin/*` & seluruh Server Actions memverifikasi `admin_users`
 *    satu kali per request lewat `requireAdmin()` / `requireAdminForAction()` yang di-cache.
 */
export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url, key } = getPublicSupabaseConfig();

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const identity = await verifySupabaseSessionClaims(supabase);
  const hasAuthenticatedUser = Boolean(identity);
  const { pathname, search } = request.nextUrl;

  // 1. Proteksi API Admin (/api/admin/*) — cek penuh sesi + keanggotaan admin_users
  if (pathname.startsWith("/api/admin")) {
    let isAdmin = false;
    if (identity) {
      const { data: adminRow, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", identity.userId)
        .maybeSingle();
      isAdmin = Boolean(!adminError && adminRow);
    }

    if (!isAdmin) {
      const denied = NextResponse.json(
        {
          ok: false,
          code: "UNAUTHORIZED",
          message: hasAuthenticatedUser
            ? "Akses ditolak. Akun ini tidak terdaftar sebagai pengelola."
            : "Autentikasi pengelola diperlukan.",
        },
        { status: hasAuthenticatedUser ? 403 : 401 }
      );
      return copyResponseCookies(supabaseResponse, denied);
    }

    return supabaseResponse;
  }

  // 2. Halaman Login Admin (/admin/login) — hindari redirect loop
  if (isAdminLoginPath(pathname)) {
    if (identity) {
      const { data: adminRow, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", identity.userId)
        .maybeSingle();

      if (!adminError && adminRow) {
        const targetPath = sanitizeAdminRedirectPath(
          request.nextUrl.searchParams.get("next")
        );
        const redirectResponse = NextResponse.redirect(
          new URL(targetPath, request.url)
        );
        return copyResponseCookies(supabaseResponse, redirectResponse);
      }
    }

    return supabaseResponse;
  }

  // 3. Halaman & Server Actions Admin terproteksi (/admin & /admin/*)
  //    User tanpa sesi langsung diarahkan ke /admin/login tanpa query DB;
  //    keanggotaan `admin_users` diverifikasi 1x di ProtectedAdminLayout / Server Actions.
  if (!identity) {
    const loginUrl = new URL("/admin/login", request.url);
    if (pathname !== "/admin") {
      const requestedPath = `${pathname}${search}`;
      const safeNext = sanitizeAdminRedirectPath(requestedPath);
      if (safeNext !== "/admin") {
        loginUrl.searchParams.set("next", safeNext);
      }
    }

    const redirectResponse = NextResponse.redirect(loginUrl);
    return copyResponseCookies(supabaseResponse, redirectResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
