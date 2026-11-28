import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeAdminRedirectPath } from "@/lib/admin-redirect";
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
 * Lapisan pertahanan pertama (defense-in-depth bersama `requireAdmin()` di layout,
 * Server Actions, dan Route Handlers):
 * 1. Menyegarkan token sesi `@supabase/ssr` pada cookie request & response.
 * 2. Memverifikasi identitas via `supabase.auth.getUser()` (bukan `getSession()`).
 * 3. Memverifikasi keanggotaan `public.admin_users(user_id)` di bawah RLS.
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

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  const hasAuthenticatedUser = Boolean(user && !userError);
  let isAdmin = false;

  if (hasAuthenticatedUser && user) {
    const { data: adminRow, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    isAdmin = Boolean(!adminError && adminRow);
  }

  const { pathname, search } = request.nextUrl;

  // 1. Proteksi API Admin (/api/admin/*)
  if (pathname.startsWith("/api/admin")) {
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
    if (isAdmin) {
      const targetPath = sanitizeAdminRedirectPath(
        request.nextUrl.searchParams.get("next")
      );
      const redirectResponse = NextResponse.redirect(
        new URL(targetPath, request.url)
      );
      return copyResponseCookies(supabaseResponse, redirectResponse);
    }

    return supabaseResponse;
  }

  // 3. Seluruh halaman Admin terproteksi (/admin & /admin/*)
  if (!isAdmin) {
    const loginUrl = new URL("/admin/login", request.url);
    if (hasAuthenticatedUser) {
      loginUrl.searchParams.set("error", "unauthorized");
    } else if (pathname !== "/admin") {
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
