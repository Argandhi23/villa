import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ArrowLeftIcon, CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderLookupClient } from "@/features/payments/components/order-lookup-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cek Status Pesanan",
  description:
    "Lacak status pemesanan Villa Pondok Rummi, lihat instruksi rekening pembayaran, dan unggah bukti transfer Anda secara aman.",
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
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-5 py-8 sm:px-8 sm:py-12">
      <header className="flex flex-col gap-4 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2.5 text-muted-foreground"
            render={<Link href="/" />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" strokeWidth={1.5} />
            Kembali ke Beranda
          </Button>

          <Button
            variant="outline"
            size="sm"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            <CalendarIcon data-icon="inline-start" strokeWidth={1.5} />
            Cek Ketersediaan &amp; Booking
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="type-hero text-foreground">Cek Status Pesanan</h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Pantau status reservasi Villa Pondok Rummi, salin nomor rekening
            pembayaran, dan unggah bukti transfer Anda di satu tempat.
          </p>
        </div>
      </header>

      <OrderLookupClient
        initialBookingCode={initialBookingCode}
        siteUrl={siteUrl}
      />
    </main>
  );
}
