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
  revalidatePath("/admin", "layout");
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
    const payload = targetDates.map((rateDate) => ({
      rate_date: rateDate,
      nightly_price: parsed.data.nightlyPrice,
      label: parsed.data.label,
    }));

    const { error } = await guard.supabase
      .from("special_rates")
      .upsert(payload, { onConflict: "rate_date" });

    if (error) {
      return mapScheduleRpcError(error, "Gagal menyimpan tarif tanggal khusus.");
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
 * Menghapus tarif tanggal khusus (`special_rates`) untuk satu tanggal tertentu.
 */
export async function deleteSpecialRateAction(
  rawInput: DeleteSpecialRateInput
): Promise<ActionResult<{ rate_date: string }>> {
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
    const { data, error } = await guard.supabase
      .from("special_rates")
      .delete()
      .eq("rate_date", parsed.data.rateDate)
      .select("rate_date")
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

    return actionOk({ rate_date: data.rate_date });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menghapus tarif tanggal khusus. Silakan coba kembali."
    );
  }
}
