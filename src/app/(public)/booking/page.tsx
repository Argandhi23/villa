import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { SearchCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveBookingPrefill } from "@/features/availability/calendar-utils";
import { getBookingPageInitialData } from "@/features/availability/queries";
import { BookingFlowClient } from "@/features/booking/components/booking-flow-client";
import { PublicSubpageHeader } from "@/features/villa/components/public-subpage-header";
import { getStartingRoomPrice } from "@/features/villa/villa-utils";
import { formatRupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pemesanan & Ketersediaan",
  description:
    "Pilih tipe kamar di Villa Pondok Rumi, cek kalender ketersediaan real-time per kamar, lihat rincian harga per malam, dan ajukan pemesanan langsung.",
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

  const rawKamar = Array.isArray(resolvedParams.kamar)
    ? resolvedParams.kamar[0]
    : resolvedParams.kamar;
  const normalizedKamar = rawKamar?.trim().toLowerCase() ?? "";

  const initialRoom =
    initialData.rooms.find(
      (room) =>
        room.slug.toLowerCase() === normalizedKamar ||
        room.id.toLowerCase() === normalizedKamar
    ) ??
    initialData.rooms[0] ??
    null;

  const initialRoomUnavailable = initialRoom
    ? (initialData.unavailableByRoomId[initialRoom.id] ?? [])
    : initialData.unavailableDates;

  const unavailableSet = new Set(
    initialRoomUnavailable.map((item) => item.date)
  );

  const prefill = resolveBookingPrefill({
    searchParams: resolvedParams,
    todayIso: initialData.todayIso,
    rangeTo: initialData.rangeTo,
    maxNightsOnline: initialData.settings.max_nights_online,
    maxGuests: initialRoom?.max_guests ?? initialData.settings.max_guests,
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

  const startingPrice = getStartingRoomPrice(
    initialData.rooms,
    initialData.settings
  );
  const roomCount = initialData.rooms.length || initialData.settings.bedrooms;
  const totalUnitCount =
    initialData.rooms.reduce((sum, r) => sum + (r.unit_count || 0), 0) ||
    initialData.settings.bedrooms;

  return (
    <main className="flex flex-1 flex-col">
      <PublicSubpageHeader
        title="Ketersediaan & Pemesanan"
        description={
          <>
            Pilih salah satu dari{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {roomCount} tipe kamar
            </span>{" "}
            di {initialData.settings.name}, tentukan tanggal menginap Anda, dan
            lihat rincian biaya secara transparan.
          </>
        }
        metaPills={[
          `${roomCount} Tipe (${totalUnitCount} Unit)`,
          `Mulai ${formatRupiah(startingPrice)}/malam`,
          `DP Minimal ${initialData.settings.dp_percentage}%`,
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
            unavailableDates: initialRoomUnavailable,
            specialRates: initialData.specialRates,
          }}
          initialUnavailableByRoomId={initialData.unavailableByRoomId}
          rooms={initialData.rooms}
          gallery={initialData.gallery}
          initialRoomId={initialRoom?.id ?? null}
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
