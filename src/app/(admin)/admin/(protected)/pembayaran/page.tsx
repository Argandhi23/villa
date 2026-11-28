import type { Metadata } from "next";
import { AdminPhasePlaceholder } from "@/features/admin/components/admin-phase-placeholder";

export const metadata: Metadata = {
  title: "Pembayaran",
};

export default function AdminPembayaranPlaceholderPage() {
  return (
    <AdminPhasePlaceholder
      title="Manajemen Pembayaran"
      description="Buku besar seluruh transaksi DP, pelunasan, biaya tambahan, dan refund. Untuk saat ini, verifikasi bukti transfer sudah dapat dilakukan langsung melalui Dashboard maupun halaman Detail Pemesanan."
    />
  );
}
