import type { Metadata } from "next";
import { AdminPhasePlaceholder } from "@/features/admin/components/admin-phase-placeholder";

export const metadata: Metadata = {
  title: "Laporan",
};

export default function AdminLaporanPlaceholderPage() {
  return (
    <AdminPhasePlaceholder
      title="Laporan Pemesanan & Pendapatan"
      description="Ringkasan kas terverifikasi, tingkat okupansi, cetak PDF A4, dan ekspor Excel (.xlsx) & CSV."
    />
  );
}
