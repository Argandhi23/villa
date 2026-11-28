import type { Metadata } from "next";
import { AdminPhasePlaceholder } from "@/features/admin/components/admin-phase-placeholder";

export const metadata: Metadata = {
  title: "Pelanggan",
};

export default function AdminPelangganPlaceholderPage() {
  return (
    <AdminPhasePlaceholder
      title="Data Pelanggan"
      description="Direktori pelanggan terdaftar, catatan internal pengelola, dan riwayat lengkap pemesanan per tamu."
    />
  );
}
