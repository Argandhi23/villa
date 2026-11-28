import type { Metadata } from "next";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: {
    default: "Dashboard Pengelola",
    template: "%s | Panel Pengelola Villa Pondok Rummi",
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
  const { supabase, admin } = await requireAdmin();

  const [settingsRes, pendingPaymentsRes] = await Promise.all([
    supabase
      .from("villa_settings")
      .select("name")
      .eq("id", 1)
      .maybeSingle(),
    supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending_verification"),
  ]);

  const villaName = settingsRes.data?.name || "Villa Pondok Rummi";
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
