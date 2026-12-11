import type { Metadata } from "next";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { getPublicVillaSettings } from "@/features/villa/queries";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: {
    default: "Dashboard Pengelola",
    template: "%s | Panel Pengelola Villa Pondok Rumi",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Jalankan verifikasi admin (React.cache) & cached villa_settings secara paralel
  const [{ supabase, admin }, cachedSettings] = await Promise.all([
    requireAdmin(),
    getPublicVillaSettings(),
  ]);

  const pendingPaymentsRes = await supabase
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending_verification");

  const villaName = cachedSettings?.name || "Villa Pondok Rumi";
  const pendingProofCount = pendingPaymentsRes.count ?? 0;

  return (
    <AdminShell
      villaName={villaName}
      admin={{
        fullName: admin.fullName,
        email: admin.email,
      }}
      pendingProofCount={pendingProofCount}
    >
      {children}
    </AdminShell>
  );
}
