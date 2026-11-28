import type { Metadata } from "next";
import { AdminPhasePlaceholder } from "@/features/admin/components/admin-phase-placeholder";

export const metadata: Metadata = {
  title: "Pengaturan",
};

export default function AdminPengaturanPlaceholderPage() {
  return (
    <AdminPhasePlaceholder
      title="Pengaturan Informasi Villa"
      description="Kelola identitas villa, tarif weekday/weekend, fasilitas unggulan, galeri foto, serta informasi rekening dan kontak WhatsApp."
    />
  );
}
