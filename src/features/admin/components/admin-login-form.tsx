"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  LockKeyholeIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

const emailValidator = z.email();

const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email pengelola wajib diisi.")
    .refine(
      (value) => emailValidator.safeParse(value).success,
      "Format alamat email tidak valid."
    ),
  password: z
    .string()
    .min(1, "Kata sandi wajib diisi.")
    .min(6, "Kata sandi minimal 6 karakter."),
});

function mapSupabaseLoginError(rawMessage: string): string {
  const lowered = rawMessage.toLowerCase();

  if (
    lowered.includes("invalid login credentials") ||
    lowered.includes("invalid_credentials")
  ) {
    return "Email atau kata sandi tidak sesuai. Silakan periksa kembali.";
  }

  if (lowered.includes("email not confirmed")) {
    return "Email akun ini belum dikonfirmasi. Hubungi administrator sistem.";
  }

  if (lowered.includes("too many requests") || lowered.includes("rate limit")) {
    return "Terlalu banyak percobaan masuk dalam waktu singkat. Mohon tunggu beberapa menit.";
  }

  return "Gagal masuk ke panel pengelola. Silakan coba kembali beberapa saat lagi.";
}

interface AdminLoginFormProps {
  nextPath: string;
  initialError?: string;
}

export function AdminLoginForm({
  nextPath,
  initialError,
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(
    initialError ?? null
  );
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = adminLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const flattened = z.flattenError(parsed.error);
      setFieldErrors({
        email: flattened.fieldErrors.email?.[0],
        password: flattened.fieldErrors.password?.[0],
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error || !data.user) {
        setFormError(mapSupabaseLoginError(error?.message ?? ""));
        setIsSubmitting(false);
        return;
      }

      // Verifikasi keanggotaan admin_users di bawah RLS sebelum masuk dashboard
      const { data: adminRow, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (adminError || !adminRow) {
        await supabase.auth.signOut();
        setFormError(
          "Akun ini tidak terdaftar sebagai pengelola Villa Pondok Rummi."
        );
        setIsSubmitting(false);
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setFormError(
        "Terjadi kendala koneksi saat memverifikasi akun. Silakan coba kembali."
      );
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="admin-login-form"
      className="flex flex-col gap-5"
    >
      {formError ? (
        <Alert variant="destructive" data-testid="admin-login-error">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Tidak Dapat Masuk</AlertTitle>
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <FieldGroup>
        <Field data-invalid={Boolean(fieldErrors.email) || undefined}>
          <FieldLabel htmlFor="admin-email">Email Pengelola</FieldLabel>
          <Input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="pengelola@pondokrummi.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email) || undefined}
          />
          {fieldErrors.email ? (
            <FieldError>{fieldErrors.email}</FieldError>
          ) : null}
        </Field>

        <Field data-invalid={Boolean(fieldErrors.password) || undefined}>
          <FieldLabel htmlFor="admin-password">Kata Sandi</FieldLabel>
          <div className="relative">
            <Input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
              aria-label={
                showPassword
                  ? "Sembunyikan kata sandi"
                  : "Tampilkan kata sandi"
              }
              className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOffIcon strokeWidth={1.5} className="size-4" />
              ) : (
                <EyeIcon strokeWidth={1.5} className="size-4" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <FieldError>{fieldErrors.password}</FieldError>
          ) : null}
        </Field>
      </FieldGroup>

      <Button
        type="submit"
        size="lg"
        disabled={isSubmitting}
        data-testid="admin-login-submit"
        className="w-full"
      >
        {isSubmitting ? (
          <>
            <Spinner data-icon="inline-start" />
            Memverifikasi...
          </>
        ) : (
          <>
            <LockKeyholeIcon data-icon="inline-start" strokeWidth={1.5} />
            Masuk ke Panel Pengelola
          </>
        )}
      </Button>
    </form>
  );
}
