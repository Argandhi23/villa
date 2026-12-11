import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderLookupClient } from "@/features/payments/components/order-lookup-client";
import { PublicSubpageHeader } from "@/features/villa/components/public-subpage-header";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cek Status Pesanan",
  description:
    "Lacak status pemesanan Villa Pondok Rumi, lihat instruksi rekening pembayaran, dan unggah bukti transfer Anda secara aman.",
};

interface CekPesananPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function sanitizeBookingCodeParam(raw: string | string[] | undefined): string {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (!first) {
    return "";
  }
  const cleaned = first.trim().toUpperCase();
  if (!/^[A-Z0-9-]{1,32}$/.test(cleaned)) {
    return "";
  }
  return cleaned;
}

export default async function CekPesananPage({
  searchParams,
}: CekPesananPageProps) {
  const [resolvedParams, requestHeaders] = await Promise.all([
    searchParams,
    headers(),
  ]);

  // Hanya membaca prefill ?kode= (non-PII); nomor WhatsApp TIDAK pernah dibaca dari URL
  // dan nol data pesanan dirender pada HTML awal sebelum verifikasi server-side.
  const initialBookingCode = sanitizeBookingCodeParam(resolvedParams.kode);

  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const forwardedHost =
    requestHeaders.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    requestHeaders.get("host")?.trim();
  const forwardedProto =
    requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (forwardedHost &&
    (forwardedHost.startsWith("localhost") ||
      forwardedHost.startsWith("127.0.0.1"))
      ? "http"
      : "https");

  const siteUrl =
    configuredSiteUrl ||
    (forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : "http://localhost:3000");

  return (
    <main className="flex flex-1 flex-col">
      <PublicSubpageHeader
        title="Cek Status Pesanan"
        description="Pantau status reservasi Villa Pondok Rumi, salin nomor rekening pembayaran, dan unggah bukti transfer Anda di satu tempat."
        actions={
          <Button
            variant="outline"
            size="sm"
            className="rounded-full bg-card/95"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            <CalendarIcon data-icon="inline-start" strokeWidth={1.5} />
            Kalender &amp; Booking
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
        <OrderLookupClient
          initialBookingCode={initialBookingCode}
          siteUrl={siteUrl}
        />
      </div>
    </main>
  );
}
