import type { JWK, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;

interface CachedJwks {
  keys: JWK[];
  expiresAt: number;
}

let cachedJwks: CachedJwks | null = null;
let inFlightJwksFetch: Promise<CachedJwks | null> | null = null;

async function getCachedSupabaseJwks(): Promise<{ keys: JWK[] } | undefined> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    return { keys: cachedJwks.keys };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!supabaseUrl) {
    return undefined;
  }

  if (!inFlightJwksFetch) {
    const jwksUrl = `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/.well-known/jwks.json`;
    inFlightJwksFetch = fetch(jwksUrl, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          return null;
        }
        const json = (await res.json()) as { keys?: unknown };
        if (!Array.isArray(json.keys) || json.keys.length === 0) {
          return null;
        }
        const entry: CachedJwks = {
          keys: json.keys as JWK[],
          expiresAt: Date.now() + JWKS_CACHE_TTL_MS,
        };
        cachedJwks = entry;
        return entry;
      })
      .catch(() => null)
      .finally(() => {
        inFlightJwksFetch = null;
      });
  }

  const resolved = await inFlightJwksFetch;
  return resolved ? { keys: resolved.keys } : undefined;
}

export interface VerifiedSessionIdentity {
  userId: string;
  email: string | null;
}

/**
 * Memverifikasi JWT sesi Supabase secara kriptografis menggunakan `getClaims()`
 * dengan cache JWKS proses (ES256 lokal < 1 ms, tanpa round-trip HTTP ke Auth server;
 * otomatis fallback ke endpoint JWKS / `getUser()` jika `kid` berotasi atau algoritma simetris).
 */
export async function verifySupabaseSessionClaims(
  supabase: SupabaseClient<Database>
): Promise<VerifiedSessionIdentity | null> {
  const jwks = await getCachedSupabaseJwks();
  const { data, error } = await supabase.auth.getClaims(
    undefined,
    jwks ? { jwks } : undefined
  );

  if (error || !data?.claims?.sub) {
    return null;
  }

  const sub = String(data.claims.sub).trim();
  if (!sub) {
    return null;
  }

  const email =
    typeof data.claims.email === "string" && data.claims.email.trim().length > 0
      ? data.claims.email
      : null;

  return {
    userId: sub,
    email,
  };
}
