import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ArrowLeftIcon, SearchCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveBookingPrefill } from "@/features/availability/calendar-utils";
import { getBookingPageInitialData } from "@/features/availability/queries";
import { BookingFlowClient } from "@/features/booking/components/booking-flow-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pemesanan & Ketersediaan",
  description:
    "Cek kalender ketersediaan terbaru Villa Pondok Rummi, lihat rincian harga per malam, dan ajukan pemesanan secara langsung.",
};

interface BookingPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function BookingPage({ searchParams }: BookingPageProps) {
  const [resolvedParams, initialData, requestHeaders] = await Promise.all([
    searchParams,
    getBookingPageInitialData(),
    headers(),
  ]);

  const unavailableSet = new Set(
    initialData.unavailableDates.map((item) => item.date)
  );

  const prefill = resolveBookingPrefill({
    searchParams: resolvedParams,
    todayIso: initialData.todayIso,
    rangeTo: initialData.rangeTo,
    maxNightsOnline: initialData.settings.max_nights_online,
    maxGuests: initialData.settings.max_guests,
    unavailableSet,
  });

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
    (forwardedHost ? `${forwardedProto}://${forwardedHost}` : "http://localhost:3000");

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-5 py-8 sm:px-8 sm:py-12">
      {/* Header Halaman Editorial */}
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
            render={<Link href="/cek-pesanan" prefetch={false} />}
            nativeButton={false}
          >
            <SearchCheckIcon data-icon="inline-start" strokeWidth={1.5} />
            Cek Status Pesanan
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="type-hero text-foreground">
            Pemesanan &amp; Ketersediaan
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Pilih tanggal menginap Anda di {initialData.settings.name}. Seluruh
            unit villa disewakan eksklusif untuk satu rombongan hingga{" "}
            <span className="font-medium text-foreground tabular-nums">
              {initialData.settings.max_guests} tamu
            </span>
            .
          </p>
        </div>
      </header>

      <BookingFlowClient
        initialAvailability={{
          todayIso: initialData.todayIso,
          rangeFrom: initialData.rangeFrom,
          rangeTo: initialData.rangeTo,
          unavailableDates: initialData.unavailableDates,
          specialRates: initialData.specialRates,
        }}
        settings={initialData.settings}
        coverPhoto={initialData.coverPhoto}
        siteUrl={siteUrl}
        initialCheckIn={prefill.checkIn}
        initialCheckOut={prefill.checkOut}
        initialGuests={prefill.guests}
        prefillNotice={prefill.notice}
      />
    </main>
  );
}
