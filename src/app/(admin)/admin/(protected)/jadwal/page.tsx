import type { Metadata } from "next";
import { AdminPhasePlaceholder } from "@/features/admin/components/admin-phase-placeholder";

export const metadata: Metadata = {
  title: "Jadwal Villa",
};

export default function AdminJadwalPlaceholderPage() {
  return (
    <AdminPhasePlaceholder
      title="Jadwal Villa"
      description="Kalender bulanan pemesanan, blokir tanggal perawatan, dan pengaturan tarif tanggal khusus (Peak Season)."
    />
  );
}
