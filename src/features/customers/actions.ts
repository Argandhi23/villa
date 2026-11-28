"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  adminUpdateCustomerSchema,
  type AdminUpdateCustomerInput,
} from "@/features/customers/schemas";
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
    "Mohon periksa kembali data pelanggan yang dimasukkan.";
  return { firstMessage, fieldErrors };
}

/**
 * Memperbarui profil pelanggan (`full_name`, `email`, `address`, `internal_notes`)
 * menggunakan `requireAdminForAction()` + `server.ts` (RLS aktif).
 * Nomor WhatsApp dijaga tetap read-only agar sinkron dengan riwayat lookup tamu.
 */
export async function updateCustomerAction(
  rawInput: AdminUpdateCustomerInput
): Promise<
  ActionResult<{
    id: string;
    full_name: string;
    email: string | null;
    address: string | null;
    internal_notes: string | null;
  }>
> {
  const guard = await requireAdminForAction();
  if (!guard.ok) {
    return guard.response;
  }

  const parsed = adminUpdateCustomerSchema.safeParse(rawInput);
  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodFieldErrors(parsed.error);
    return actionErr("VALIDATION_ERROR", firstMessage, fieldErrors);
  }

  try {
    const { data, error } = await guard.supabase
      .from("customers")
      .update({
        full_name: parsed.data.fullName,
        email: parsed.data.email || null,
        address: parsed.data.address || null,
        internal_notes: parsed.data.internalNotes || null,
      })
      .eq("id", parsed.data.customerId)
      .select("id, full_name, email, address, internal_notes")
      .maybeSingle();

    if (error) {
      if (error.code === "42501") {
        return actionErr(
          "UNAUTHORIZED",
          "Sesi pengelola tidak valid atau Anda tidak memiliki izin untuk mengubah data pelanggan."
        );
      }
      return actionErr(
        "INTERNAL_ERROR",
        "Gagal menyimpan perubahan data pelanggan. Silakan coba kembali."
      );
    }

    if (!data) {
      return actionErr("NOT_FOUND", "Data pelanggan tidak ditemukan.");
    }

    revalidatePath("/admin/pelanggan");
    revalidatePath(`/admin/pelanggan/${parsed.data.customerId}`);
    revalidatePath("/admin/pemesanan");

    return actionOk({
      id: data.id,
      full_name: data.full_name,
      email: data.email,
      address: data.address,
      internal_notes: data.internal_notes,
    });
  } catch {
    return actionErr(
      "INTERNAL_ERROR",
      "Terjadi kendala saat menyimpan data pelanggan. Silakan coba kembali."
    );
  }
}
