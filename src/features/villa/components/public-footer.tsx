import Link from "next/link";
import {
  ArrowUpRightIcon,
  AtSignIcon,
  ClockIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
} from "lucide-react";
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

interface PublicFooterProps {
  settings: PublicVillaSettings | null;
}

export function PublicFooter({ settings }: PublicFooterProps) {
  const villaName = settings?.name ?? "Villa Pondok Rummi";
  const mapsUrl = sanitizeExternalUrl(settings?.maps_url);
  const whatsappUrl = settings
    ? buildGeneralInquiryWhatsAppUrl(settings.whatsapp_number, settings.name)
    : null;
  const instagramUrl = buildInstagramUrl(settings?.instagram_handle);
  const tzAbbr = getIndonesianTimeZoneAbbr(settings?.timezone);
  const currentYear = getTodayIsoInTimeZone(settings?.timezone).slice(0, 4);

  return (
    <footer className="border-t border-border bg-secondary pt-14 pb-28 text-foreground md:pb-14">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 sm:px-8">
        <div className="grid gap-10 md:grid-cols-12 md:gap-8">
          {/* Identitas & Lokasi */}
          <div className="flex flex-col gap-4 md:col-span-5">
            <Link
              href="/"
              className="w-fit font-serif text-2xl leading-tight font-medium tracking-[-0.02em] text-foreground transition-opacity duration-150 hover:opacity-80"
            >
              {villaName}
            </Link>

            {settings?.tagline ? (
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                {settings.tagline}
              </p>
            ) : null}

            {settings?.address ? (
              <div className="mt-1 flex flex-col gap-2 text-sm text-muted-foreground">
                <p className="flex items-start gap-2.5 leading-relaxed">
                  <MapPinIcon
                    aria-hidden={true}
                    strokeWidth={1.5}
                    className="mt-0.5 size-4 shrink-0 text-primary"
                  />
                  <span>{settings.address}</span>
                </p>

                {mapsUrl ? (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-6.5 inline-flex min-h-7 w-fit items-center gap-1 py-1 text-sm font-medium text-primary underline-offset-4 transition-colors duration-150 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Buka di Google Maps</span>
                    <ArrowUpRightIcon
                      aria-hidden={true}
                      strokeWidth={1.5}
                      className="size-3.5"
                    />
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Navigasi Cepat */}
          <div className="flex flex-col gap-2.5 md:col-span-3">
            <h2 className="text-sm font-semibold text-foreground">Navigasi</h2>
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
                  Cek Ketersediaan &amp; Booking
                </Link>
              </li>
              <li>
                <Link
                  href="/cek-pesanan"
                  prefetch={false}
                  className="inline-flex min-h-7 items-center py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Cek Status Pesanan
                </Link>
              </li>
            </ul>
          </div>

          {/* Kontak Pengelola & Jam Operasional */}
          <div className="flex flex-col gap-4 md:col-span-4">
            <h2 className="text-sm font-semibold text-foreground">
              Kontak Pengelola
            </h2>

            {whatsappUrl ? (
              <div className="flex flex-wrap gap-2.5">
                <Button
                  variant="outline"
                  size="default"
                  render={
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                  nativeButton={false}
                >
                  <MessageCircleIcon
                    data-icon="inline-start"
                    strokeWidth={1.5}
                  />
                  Hubungi via WhatsApp
                </Button>
              </div>
            ) : null}

            <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
              {settings ? (
                <li className="flex min-h-7 items-center gap-2.5 py-1 tabular-nums">
                  <ClockIcon
                    aria-hidden={true}
                    strokeWidth={1.5}
                    className="size-4 shrink-0 text-primary"
                  />
                  <span>
                    Check-in {settings.check_in_time} {tzAbbr} &bull; Check-out{" "}
                    {settings.check_out_time} {tzAbbr}
                  </span>
                </li>
              ) : null}

              {settings?.contact_email ? (
                <li>
                  <a
                    href={`mailto:${settings.contact_email}`}
                    className="inline-flex min-h-7 items-center gap-2.5 py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                    className="inline-flex min-h-7 items-center gap-2.5 py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
        </div>

        <Separator />

        <div className="flex flex-col justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p className="tabular-nums">
            &copy; {currentYear} {villaName}. Seluruh hak cipta dilindungi.
          </p>
          <p>Sewa eksklusif satu unit villa utuh.</p>
        </div>
      </div>
    </footer>
  );
}
