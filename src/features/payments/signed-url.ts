import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { SIGNED_PROOF_URL_TTL_SECONDS } from "@/features/payments/schemas";

export const PAYMENT_PROOFS_BUCKET = "payment-proofs";

/**
 * Menghasilkan map Signed URL berdurasi singkat (default 10 menit / 600 detik)
 * untuk daftar path objek pada bucket privat `payment-proofs`.
 * Hanya berjalan di server (dipanggil setelah verifikasi tamu atau Admin).
 */
export async function createSignedProofUrlMap(
  supabase: SupabaseClient<Database>,
  paths: readonly string[],
  expiresInSeconds: number = SIGNED_PROOF_URL_TTL_SECONDS
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(
    new Set(paths.map((p) => p.trim()).filter(Boolean))
  );
  const urlMap = new Map<string, string>();

  if (uniquePaths.length === 0) {
    return urlMap;
  }

  const { data, error } = await supabase.storage
    .from(PAYMENT_PROOFS_BUCKET)
    .createSignedUrls(uniquePaths, expiresInSeconds);

  if (!error && Array.isArray(data)) {
    for (const item of data) {
      if (item.path && item.signedUrl && !item.error) {
        urlMap.set(item.path, item.signedUrl);
      }
    }
    return urlMap;
  }

  // Fallback per-item bila batch gagal sebagian
  await Promise.all(
    uniquePaths.map(async (path) => {
      const single = await supabase.storage
        .from(PAYMENT_PROOFS_BUCKET)
        .createSignedUrl(path, expiresInSeconds);
      if (!single.error && single.data?.signedUrl) {
        urlMap.set(path, single.data.signedUrl);
      }
    })
  );

  return urlMap;
}
