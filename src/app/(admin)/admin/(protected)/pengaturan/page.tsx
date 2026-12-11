import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircleIcon, ArrowUpRightIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getAdminVillaSettingsPageData } from "@/features/villa/admin-queries";
import { parseAdminSettingsTab } from "@/features/villa/admin-schemas";
import { AdminSettingsWorkspace } from "@/features/villa/components/admin-settings-workspace";
import { requireAdmin } from "@/lib/auth";
import { formatNumberId } from "@/lib/format";

export const metadata: Metadata = {
  title: "Pengaturan Informasi Villa",
};

export const dynamic = "force-dynamic";

interface AdminPengaturanPageProps {
  searchParams: Promise<{
    tab?: string | string[];
  }>;
}

export default async function AdminPengaturanPage({
  searchParams,
}: AdminPengaturanPageProps) {
  const { supabase } = await requireAdmin();
  const [rawParams, pageData] = await Promise.all([
    searchParams,
    getAdminVillaSettingsPageData(supabase),
  ]);

  const initialTab = parseAdminSettingsTab(rawParams.tab);
  const activeFacilitiesCount = pageData.facilities.filter(
    (facility) => facility.is_active
  ).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Pengaturan Informasi Villa
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            Kelola identitas,{" "}
            <span className="font-medium text-foreground">
              {formatNumberId(pageData.rooms.length)}
            </span>{" "}
            tipe kamar,{" "}
            <span className="font-medium text-foreground">
              {formatNumberId(activeFacilitiesCount)}
            </span>{" "}
            fasilitas aktif,{" "}
            <span className="font-medium text-foreground">
              {formatNumberId(pageData.gallery.length)}
            </span>{" "}
            foto galeri, serta rekening dan kontak resmi villa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/" target="_blank" rel="noopener noreferrer" />}
            nativeButton={false}
          >
            Lihat Beranda
            <ArrowUpRightIcon data-icon="inline-end" strokeWidth={1.5} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={
              <Link href="/galeri" target="_blank" rel="noopener noreferrer" />
            }
            nativeButton={false}
          >
            Lihat Galeri
            <ArrowUpRightIcon data-icon="inline-end" strokeWidth={1.5} />
          </Button>
        </div>
      </div>

      {!pageData.settings ? (
        <Alert variant="destructive">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Data Pengaturan Villa Belum Tersedia</AlertTitle>
          <AlertDescription>
            Baris singleton <code>villa_settings (id = 1)</code> belum ditemukan
            di database. Jalankan seed migrasi awal terlebih dahulu.
          </AlertDescription>
        </Alert>
      ) : (
        <AdminSettingsWorkspace
          settings={pageData.settings}
          rooms={pageData.rooms}
          facilities={pageData.facilities}
          gallery={pageData.gallery}
          initialTab={initialTab}
        />
      )}
    </div>
  );
}
