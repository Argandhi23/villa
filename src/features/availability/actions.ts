"use server";

import { getFreshPublicAvailability } from "@/features/availability/queries";
import type { PublicAvailabilityData } from "@/features/availability/types";
import { actionErr, actionOk, type ActionResult } from "@/types/action";

/**
 * Menyegarkan data ketersediaan tanggal & tarif khusus secara langsung dari Supabase
 * (tanpa stale cache). Dipakai saat terjadi DATE_CONFLICT atau saat tamu kembali
 * memeriksa kalender setelah mengajukan pemesanan.
 */
export async function refreshPublicAvailabilityAction(
  roomId?: string
): Promise<ActionResult<PublicAvailabilityData>> {
  try {
    const data = await getFreshPublicAvailability(undefined, roomId);
    return actionOk(data);
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Gagal menyegarkan kalender ketersediaan. Silakan muat ulang halaman."
    );
  }
}
