import type { Metadata } from "next";
import { AdminScheduleClient } from "@/features/schedule/components/admin-schedule-client";
import { getAdminSchedulePageData } from "@/features/schedule/queries";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Manajemen Jadwal Villa",
};

export const dynamic = "force-dynamic";

interface AdminJadwalPageProps {
  searchParams: Promise<{
    bulan?: string | string[];
  }>;
}

function readSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

export default async function AdminJadwalPage({
  searchParams,
}: AdminJadwalPageProps) {
  const { supabase } = await requireAdmin();
  const rawParams = await searchParams;
  const bulan = readSingleParam(rawParams.bulan).trim() || undefined;

  const scheduleData = await getAdminSchedulePageData(supabase, bulan);

  return (
    <AdminScheduleClient
      key={`${scheduleData.year}-${scheduleData.month}`}
      data={scheduleData}
    />
  );
}
