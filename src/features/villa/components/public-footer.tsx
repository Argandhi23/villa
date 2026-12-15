import Link from "next/link";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AtSignIcon,
  ClockIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
} from "lucide-react";
import { VillaBrandLockup } from "@/components/shared/villa-logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { PublicVillaSettings } from "@/features/villa/types";
import {
  buildGeneralInquiryWhatsAppUrl,
  buildInstagramUrl,
  getIndonesianTimeZoneAbbr,
  getTodayIsoInTimeZone,
  sanitizeExternalUrl,
} from "@/features/villa/villa-utils";
import { formatWhatsappDisplay } from "@/lib/phone";

interface PublicFooterProps {
  settings: PublicVillaSettings | null;
}

export function PublicFooter({ settings }: PublicFooterProps) {
  const villaName = settings?.name ?? "Villa Pondok Rumi";
  const mapsUrl = sanitizeExternalUrl(settings?.maps_url);
  const whatsappUrl = settings
    ? buildGeneralInquiryWhatsAppUrl(settings.whatsapp_number, settings.name)
    : null;
  const instagramUrl = buildInstagramUrl(settings?.instagram_handle);
  const tzAbbr = getIndonesianTimeZoneAbbr(settings?.timezone);
  const currentYear = getTodayIsoInTimeZone(settings?.timezone).slice(0, 4);

  return (
    <footer className="border-t border-border bg-card pt-14 pb-28 text-foreground md:pb-24">
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-10 px-5 sm:px-8">
        <div className="grid gap-10 md:grid-cols-12 md:gap-8">
          {/* Kolom 1: Identitas Brand */}
          <div className="flex flex-col gap-4 md:col-span-4">
            <Link
              href="/"
              className="w-fit rounded-lg transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <VillaBrandLockup
                name={villaName}
                size="md"
                markVariant="solid"
              />
            </Link>

            {settings?.short_description || settings?.tagline ? (
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                {settings.short_description || settings.tagline}
              </p>
            ) : null}

            {settings ? (
              <p className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground tabular-nums">
                <ClockIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-3.5 shrink-0 text-accent-forest"
                />
                <span>
                  Check-in {settings.check_in_time} {tzAbbr} &bull; Check-out{" "}
                  {settings.check_out_time} {tzAbbr}
                </span>
              </p>
            ) : null}
          </div>

          {/* Kolom 2: Menu Cepat */}
          <div className="flex flex-col gap-3 md:col-span-2">
            <h2 className="text-sm font-semibold text-foreground">
              Menu Cepat
            </h2>
            <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
              <li>
                <Link
                  href="/"
                  className="inline-flex min-h-7 items-center py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Beranda
                </Link>
              </li>
              <li>
                <Link
                  href="/galeri"
                  className="inline-flex min-h-7 items-center py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Galeri &amp; Fasilitas
                </Link>
              </li>
              <li>
                <Link
                  href="/booking"
                  className="inline-flex min-h-7 items-center py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Kalender &amp; Booking
                </Link>
              </li>
              <li>
                <Link
                  href="/cek-pesanan"
                  prefetch={false}
                  className="inline-flex min-h-7 items-center py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Cek Pesanan
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolom 3: Info Kontak */}
          <div className="flex flex-col gap-3 md:col-span-3">
            <h2 className="text-sm font-semibold text-foreground">
              Info Kontak
            </h2>

            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              {settings?.address ? (
                <li className="flex flex-col gap-1">
                  <span className="flex items-start gap-2 leading-relaxed">
                    <MapPinIcon
                      aria-hidden={true}
                      strokeWidth={1.5}
                      className="mt-0.5 size-4 shrink-0 text-accent-forest"
                    />
                    <span>{settings.address}</span>
                  </span>
                  {mapsUrl ? (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-6 inline-flex w-fit items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
                    >
                      <span>Buka di Google Maps</span>
                      <ArrowUpRightIcon
                        aria-hidden={true}
                        strokeWidth={1.5}
                        className="size-3"
                      />
                    </a>
                  ) : null}
                </li>
              ) : null}

              {settings?.whatsapp_number && whatsappUrl ? (
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 transition-colors duration-150 hover:text-foreground tabular-nums"
                  >
                    <MessageCircleIcon
                      aria-hidden={true}
                      strokeWidth={1.5}
                      className="size-4 shrink-0 text-accent-forest"
                    />
                    <span>{formatWhatsappDisplay(settings.whatsapp_number)}</span>
                  </a>
                </li>
              ) : null}

              {settings?.contact_email ? (
                <li>
                  <a
                    href={`mailto:${settings.contact_email}`}
                    className="inline-flex items-center gap-2 transition-colors duration-150 hover:text-foreground"
                  >
                    <MailIcon
                      aria-hidden={true}
                      strokeWidth={1.5}
                      className="size-4 shrink-0 text-primary"
                    />
                    <span>{settings.contact_email}</span>
                  </a>
                </li>
              ) : null}

              {settings?.instagram_handle && instagramUrl ? (
                <li>
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 transition-colors duration-150 hover:text-foreground"
                  >
                    <AtSignIcon
                      aria-hidden={true}
                      strokeWidth={1.5}
                      className="size-4 shrink-0 text-primary"
                    />
                    <span>{settings.instagram_handle}</span>
                  </a>
                </li>
              ) : null}
            </ul>
          </div>

          {/* Kolom 4: Reservasi Langsung */}
          <div className="flex flex-col gap-3 md:col-span-3">
            <h2 className="text-sm font-semibold text-foreground">
              Reservasi Langsung
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Pilih tipe kamar favorit Anda dan pesan langsung tanpa perantara
              dengan rincian tarif transparan per malam.
            </p>
            <div className="mt-1 flex flex-col gap-2">
              <Button
                size="default"
                className="w-full rounded-full"
                render={<Link href="/booking" />}
                nativeButton={false}
              >
                Booking Sekarang
                <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
              </Button>
              <Button
                variant="outline"
                size="default"
                className="w-full rounded-full"
                render={<Link href="/cek-pesanan" prefetch={false} />}
                nativeButton={false}
              >
                Cek Status Pesanan
              </Button>
            </div>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p className="tabular-nums">
            &copy; {currentYear} {villaName}. Seluruh hak cipta dilindungi.
          </p>
          <p>Pemesanan langsung dengan ketersediaan real-time per tipe kamar.</p>
        </div>
      </div>
    </footer>
  );
}
