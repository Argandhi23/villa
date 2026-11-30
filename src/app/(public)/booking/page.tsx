import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { SearchCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveBookingPrefill } from "@/features/availability/calendar-utils";
import { getBookingPageInitialData } from "@/features/availability/queries";
import { BookingFlowClient } from "@/features/booking/components/booking-flow-client";
import { PublicSubpageHeader } from "@/features/villa/components/public-subpage-header";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pemesanan & Ketersediaan",
  description:
    "Cek kalender ketersediaan terbaru Villa, lihat rincian harga per malam, dan ajukan pemesanan secara langsung.",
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
    (forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : "http://localhost:3000");

  return (
    <main className="flex flex-1 flex-col">
      <PublicSubpageHeader
        title="Ketersediaan & Pemesanan"
        description={
          <>
            Pilih tanggal menginap Anda di {initialData.settings.name}. Seluruh
            unit villa disewakan eksklusif untuk satu rombongan hingga{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {initialData.settings.max_guests} tamu
            </span>
            .
          </>
        }
        metaPills={[
          `${initialData.settings.bedrooms} Kamar Tidur`,
          `${initialData.settings.bathrooms} Kamar Mandi`,
          `Maks. ${initialData.settings.max_guests} Tamu`,
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="rounded-full bg-card/95"
            render={<Link href="/cek-pesanan" prefetch={false} />}
            nativeButton={false}
          >
            <SearchCheckIcon data-icon="inline-start" strokeWidth={1.5} />
            Cek Status Pesanan
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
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
      </div>
    </main>
  );
}
