import "server-only";

import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { verifySupabaseSessionClaims } from "@/lib/supabase/jwks";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { actionErr, type ActionResult } from "@/types/action";
import type { Database } from "@/types/database";

export interface AuthenticatedAdmin {
  userId: string;
  email: string | null;
  fullName: string;
}

export interface AdminContext {
  supabase: SupabaseClient<Database>;
  admin: AuthenticatedAdmin;
}

export type OptionalAdminResult =
  | {
      supabase: SupabaseClient<Database>;
      admin: AuthenticatedAdmin;
      hasAuthenticatedUser: true;
    }
  | {
      supabase: SupabaseClient<Database>;
      admin: null;
      hasAuthenticatedUser: boolean;
    };

/**
 * Memeriksa sesi Supabase Auth melalui `getClaims()` terverifikasi kriptografis (ES256 JWKS)
 * serta memverifikasi keanggotaan `public.admin_users(user_id)` di bawah RLS.
 * Di-deduplikasi per-request via `React.cache()` sehingga Layout + Page berbagi 1 hasil.
 */
export const getOptionalAdmin = cache(
  async (): Promise<OptionalAdminResult> => {
    const supabase = await createServerSupabaseClient();
    const identity = await verifySupabaseSessionClaims(supabase);

    if (!identity) {
      return {
        supabase,
        admin: null,
        hasAuthenticatedUser: false,
      };
    }

    const { data: adminRow, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id, full_name")
      .eq("user_id", identity.userId)
      .maybeSingle();

    if (adminError || !adminRow) {
      return {
        supabase,
        admin: null,
        hasAuthenticatedUser: true,
      };
    }

    return {
      supabase,
      admin: {
        userId: identity.userId,
        email: identity.email,
        fullName: adminRow.full_name,
      },
      hasAuthenticatedUser: true,
    };
  }
);

/**
 * Server Component & Layout Guard (`src/app/(admin)/admin/(protected)/layout.tsx`
 * dan halaman `/admin/*`). Mengarahkan pengguna yang belum masuk atau bukan
 * pengelola terdaftar ke `/admin/login`.
 */
export async function requireAdmin(): Promise<AdminContext> {
  const result = await getOptionalAdmin();

  if (!result.admin) {
    redirect(
      result.hasAuthenticatedUser
        ? "/admin/login?error=unauthorized"
        : "/admin/login"
    );
  }

  return {
    supabase: result.supabase,
    admin: result.admin,
  };
}

export type AdminActionGuardResult =
  | ({ ok: true } & AdminContext)
  | { ok: false; response: ActionResult<never> };

/**
 * Guard untuk seluruh Admin Server Actions.
 * Mengembalikan `ActionResult` berkode `UNAUTHORIZED` jika sesi tidak valid
 * atau akun tidak terdaftar di `admin_users`.
 */
export async function requireAdminForAction(): Promise<AdminActionGuardResult> {
  const result = await getOptionalAdmin();

  if (!result.admin) {
    return {
      ok: false,
      response: actionErr(
        "UNAUTHORIZED",
        result.hasAuthenticatedUser
          ? "Akses ditolak. Akun ini tidak terdaftar sebagai pengelola Villa."
          : "Sesi pengelola Anda telah berakhir. Silakan masuk kembali."
      ),
    };
  }

  return {
    ok: true,
    supabase: result.supabase,
    admin: result.admin,
  };
}

export type AdminApiGuardResult =
  | ({ ok: true } & AdminContext)
  | { ok: false; status: 401 | 403; message: string };

/**
 * Guard untuk seluruh Route Handler `/api/admin/*`.
 */
export async function requireAdminForApi(): Promise<AdminApiGuardResult> {
  const result = await getOptionalAdmin();

  if (!result.admin) {
    return {
      ok: false,
      status: result.hasAuthenticatedUser ? 403 : 401,
      message: result.hasAuthenticatedUser
        ? "Akses ditolak. Akun ini tidak terdaftar sebagai pengelola."
        : "Autentikasi pengelola diperlukan.",
    };
  }

  return {
    ok: true,
    supabase: result.supabase,
    admin: result.admin,
  };
}
