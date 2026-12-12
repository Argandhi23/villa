"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { expandInclusiveDateRange } from "@/features/schedule/calendar-helpers";
import { mapScheduleRpcError } from "@/features/schedule/rpc-errors";
import {
  createBlockedDateSchema,
  deleteBlockedDateSchema,
  deleteSpecialRateSchema,
  MAX_SPECIAL_RATE_RANGE_DAYS,
  upsertSpecialRatesSchema,
  type CreateBlockedDateInput,
  type DeleteBlockedDateInput,
  type DeleteSpecialRateInput,
  type UpsertSpecialRatesInput,
} from "@/features/schedule/schemas";
import { requireAdminForAction } from "@/lib/auth";
import { actionErr, actionOk, type ActionResult } from "@/types/action";

function extractZodFieldErrors(error: z.ZodError): {
  firstMessage: string;
  fieldErrors: Record<string, string[]>;
} {
  const flattened = z.flattenError(error);
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }
  const firstMessage =
    Object.values(fieldErrors)[0]?.[0] ??
    "Mohon periksa kembali data jadwal yang dimasukkan.";
  return { firstMessage, fieldErrors };
}

function revalidateScheduleRoutes() {
  revalidatePath("/admin/jadwal");
  revalidatePath("/booking");
}

/**
 * Menambahkan blokir tanggal villa secara atomik via RPC `create_blocked_date`.
 * Menolak secara otomatis bila bertabrakan dengan pemesanan aktif (interval `[start_date, end_date)`).
 */
export async function createBlockedDateAction(
  rawInput: CreateBlockedDateInput
): Promise<
  ActionResult<{
    id: string;
    room_id: string | null;
    room_unit_id: string | null;
    start_date: string;
    end_date: string;
    reason: string;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = createBlockedDateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase.rpc("create_blocked_date", {
      p_start_date: parsed.data.startDate,
      p_end_date: parsed.data.endDate,
      p_reason: parsed.data.reason,
      ...(parsed.data.roomId ? { p_room_id: parsed.data.roomId } : {}),
      ...(parsed.data.roomUnitId
        ? { p_room_unit_id: parsed.data.roomUnitId }
        : {}),
    });

    if (error) {
      return mapScheduleRpcError(error);
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return actionErr(
        "INTERNAL_ERROR",
        "Blokir tanggal tidak menghasilkan data terbaru. Silakan muat ulang halaman."
      );
    }

    revalidateScheduleRoutes();

    return actionOk({
      id: row.id,
      room_id: row.room_id ?? null,
      room_unit_id: row.room_unit_id ?? null,
      start_date: row.start_date,
      end_date: row.end_date,
      reason: row.reason,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menyimpan blokir tanggal. Silakan coba kembali."
    );
  }
}

/**
 * Menghapus entri blokir tanggal (`blocked_dates`) menggunakan `server.ts` (RLS Admin aktif).
 */
export async function deleteBlockedDateAction(
  rawInput: DeleteBlockedDateInput
): Promise<ActionResult<{ id: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = deleteBlockedDateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("blocked_dates")
      .delete()
      .eq("id", parsed.data.id)
      .select("id")
      .maybeSingle();

    if (error) {
      return mapScheduleRpcError(error, "Gagal menghapus blokir tanggal.");
    }

    if (!data) {
      return actionErr(
        "NOT_FOUND",
        "Data blokir tanggal tidak ditemukan atau sudah dihapus."
      );
    }

    revalidateScheduleRoutes();

    return actionOk({ id: data.id });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menghapus blokir tanggal. Silakan coba kembali."
    );
  }
}

/**
 * Menambahkan atau memperbarui tarif tanggal khusus (`special_rates`) untuk
 * satu tanggal tunggal atau rentang tanggal inklusif.
 */
export async function upsertSpecialRatesAction(
  rawInput: UpsertSpecialRatesInput
): Promise<
  ActionResult<{
    saved_count: number;
    start_date: string;
    end_date: string;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = upsertSpecialRatesSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  const startDate = parsed.data.startDate;
  const endDate =
    parsed.data.mode === "range" && parsed.data.endDate
      ? parsed.data.endDate
      : startDate;

  let targetDates: string[];
  try {
    targetDates = expandInclusiveDateRange(
      startDate,
      endDate,
      MAX_SPECIAL_RATE_RANGE_DAYS
    );
  } catch (err) {
    return actionErr(
      "VALIDATION_ERROR",
      err instanceof Error ? err.message : "Rentang tanggal khusus tidak valid."
    );
  }

  try {
    const targetRoomId = parsed.data.roomId;
    const payload = targetDates.map((rateDate) => ({
      room_id: targetRoomId,
      rate_date: rateDate,
      nightly_price: parsed.data.nightlyPrice,
      label: parsed.data.label,
    }));

    // Karena special_rates memakai partial unique index untuk room_id NULL vs NOT NULL,
    // hapus entri lama dengan scope & tanggal yang sama sebelum menyimpan baris baru.
    let deleteQuery = guard.supabase
      .from("special_rates")
      .delete()
      .in("rate_date", targetDates);

    deleteQuery =
      targetRoomId === null
        ? deleteQuery.is("room_id", null)
        : deleteQuery.eq("room_id", targetRoomId);

    const { error: deleteError } = await deleteQuery;
    if (deleteError) {
      return mapScheduleRpcError(
        deleteError,
        "Gagal memperbarui tarif tanggal khusus sebelumnya."
      );
    }

    const { error: insertError } = await guard.supabase
      .from("special_rates")
      .insert(payload);

    if (insertError) {
      return mapScheduleRpcError(
        insertError,
        "Gagal menyimpan tarif tanggal khusus."
      );
    }

    revalidateScheduleRoutes();

    return actionOk({
      saved_count: targetDates.length,
      start_date: startDate,
      end_date: endDate,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menyimpan tarif tanggal khusus. Silakan coba kembali."
    );
  }
}

/**
 * Menghapus tarif tanggal khusus (`special_rates`) berdasarkan ID atau (tanggal + scope kamar).
 */
export async function deleteSpecialRateAction(
  rawInput: DeleteSpecialRateInput
): Promise<ActionResult<{ id: string; rate_date: string }>> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = deleteSpecialRateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    let query = guard.supabase.from("special_rates").delete();

    if (parsed.data.id) {
      query = query.eq("id", parsed.data.id);
    } else if (parsed.data.rateDate) {
      query = query.eq("rate_date", parsed.data.rateDate);
      query =
        parsed.data.roomId === null
          ? query.is("room_id", null)
          : query.eq("room_id", parsed.data.roomId);
    }

    const { data, error } = await query
      .select("id, rate_date")
      .maybeSingle();

    if (error) {
      return mapScheduleRpcError(error, "Gagal menghapus tarif tanggal khusus.");
    }

    if (!data) {
      return actionErr(
        "NOT_FOUND",
        "Tarif tanggal khusus tidak ditemukan atau sudah dihapus."
      );
    }

    revalidateScheduleRoutes();

    return actionOk({ id: data.id, rate_date: data.rate_date });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menghapus tarif tanggal khusus. Silakan coba kembali."
    );
  }
}
