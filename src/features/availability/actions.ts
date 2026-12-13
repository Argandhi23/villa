"use server";

import { z } from "zod";
import { getFreshPublicAvailability } from "@/features/availability/queries";
import type { PublicAvailabilityData } from "@/features/availability/types";
import { actionErr, actionOk, type ActionResult } from "@/types/action";

const optionalRoomIdSchema = z.uuid().optional();

/**
 * Menyegarkan data ketersediaan tanggal & tarif khusus secara langsung dari Supabase
 * (tanpa stale cache). Dipakai saat terjadi DATE_CONFLICT atau saat tamu kembali
 * memeriksa kalender setelah mengajukan pemesanan.
 */
export async function refreshPublicAvailabilityAction(
  roomId?: string
): Promise<ActionResult<PublicAvailabilityData>> {
  const parsedRoomId = optionalRoomIdSchema.safeParse(
    roomId?.trim() || undefined
  );
  if (!parsedRoomId.success) {
    return actionErr("VALIDATION_ERROR", "Pilihan tipe kamar tidak valid.");
  }

  try {
    const data = await getFreshPublicAvailability(undefined, parsedRoomId.data);
    return actionOk(data);
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Gagal menyegarkan kalender ketersediaan. Silakan muat ulang halaman."
    );
  }
}
