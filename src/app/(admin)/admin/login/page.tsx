import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { VillaBrandLockup } from "@/components/shared/villa-logo";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AdminLoginForm } from "@/features/admin/components/admin-login-form";
import { sanitizeAdminRedirectPath } from "@/lib/admin-redirect";
import { getOptionalAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Masuk Pengelola",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

interface AdminLoginPageProps {
  searchParams: Promise<{
    next?: string | string[];
    error?: string | string[];
  }>;
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeAdminRedirectPath(readSingleParam(params.next));
  const errorParam = readSingleParam(params.error);

  const authState = await getOptionalAdmin();
  if (authState.admin) {
    redirect(nextPath);
  }

  const initialError =
    errorParam === "unauthorized"
      ? "Akun yang sedang masuk tidak memiliki izin pengelola Villa Pondok Rumi. Silakan masuk dengan akun pengelola terdaftar."
      : undefined;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-12">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col items-start gap-3">
          <VillaBrandLockup
            name="Villa Pondok Rumi"
            subtitle="Panel Pengelola"
            size="md"
            markVariant="solid"
          />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Panel Pengelola Villa Pondok Rumi
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Masuk menggunakan akun pengelola terdaftar untuk mengelola
              pemesanan, pembayaran, dan operasional villa.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle as="h2">Masuk Akun Pengelola</CardTitle>
            <CardDescription>
              Akses tertutup khusus pengelola internal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AdminLoginForm nextPath={nextPath} initialError={initialError} />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3">
          <Separator />
          <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
            <Link
              href="/"
              className="inline-flex min-h-7 items-center gap-1.5 py-1 font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeftIcon strokeWidth={1.5} className="size-3.5" />
              <span>Kembali ke Website</span>
            </Link>
            <span>Pendaftaran publik dinonaktifkan</span>
          </div>
        </div>
      </div>
    </main>
  );
}
