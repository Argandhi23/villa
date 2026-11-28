import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRightIcon,
  BathIcon,
  BedDoubleIcon,
  CameraIcon,
  ClockIcon,
  MapPinIcon,
  MessageCircleIcon,
  UsersIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { FacilityHairlineList } from "@/features/villa/components/facility-hairline-list";
import { GalleryPreviewGrid } from "@/features/villa/components/gallery-preview-grid";
import { QuickAvailabilityBar } from "@/features/villa/components/quick-availability-bar";
import {
  getPublicVillaSettings,
  getPublicVillaStorefrontData,
} from "@/features/villa/queries";
import {
  buildGalleryInquiryWhatsAppUrl,
  buildGeneralInquiryWhatsAppUrl,
  extractShortLocation,
  formatWeekdayScheduleNote,
  formatWeekendScheduleNote,
  getFeaturedFacilities,
  getIndonesianTimeZoneAbbr,
  getStartingNightlyPrice,
  resolveHeroAndPreviewPhotos,
  splitPolicyItems,
  splitTextBlocks,
} from "@/features/villa/villa-utils";
import { formatRupiah } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicVillaSettings();
  if (!settings) {
    return {
      title: "Villa Pondok Rummi",
      description:
        "Informasi resmi, galeri, ketersediaan tanggal, dan pemesanan langsung Villa Pondok Rummi.",
    };
  }

  return {
    title: {
      absolute: `${settings.name} — Sewa Villa Privat`,
    },
    description: settings.short_description || settings.tagline,
  };
}

export default async function HomePage() {
  const { settings, facilities, gallery } =
    await getPublicVillaStorefrontData();

  if (!settings) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-4 px-5 py-20 sm:px-8">
        <h1 className="type-hero text-foreground">Villa Pondok Rummi</h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
          Informasi properti belum tersedia saat ini. Silakan periksa kembali
          beberapa saat lagi.
        </p>
      </main>
    );
  }

  const { coverPhoto, previewPhotos } = resolveHeroAndPreviewPhotos(gallery, 5);
  const featuredFacilities = getFeaturedFacilities(facilities, 6);
  const startingPrice = getStartingNightlyPrice(settings);
  const shortLocation = extractShortLocation(settings.address);
  const storyParagraphs = splitTextBlocks(settings.full_description);
  const bookingPolicyItems = splitPolicyItems(settings.booking_policy);
  const bookingPolicyPreview = bookingPolicyItems.slice(0, 3);
  const tzAbbr = getIndonesianTimeZoneAbbr(settings.timezone);
  const weekdayScheduleNote = formatWeekdayScheduleNote(
    settings.weekend_nights
  );
  const weekendScheduleNote = formatWeekendScheduleNote(
    settings.weekend_nights
  );
  const generalWhatsAppUrl = buildGeneralInquiryWhatsAppUrl(
    settings.whatsapp_number,
    settings.name
  );
  const galleryWhatsAppUrl = buildGalleryInquiryWhatsAppUrl(
    settings.whatsapp_number,
    settings.name
  );

  return (
    <main className="flex flex-1 flex-col">
      {/* 1. Editorial Hero */}
      <section className="bg-background pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 sm:px-8">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              <h1 className="type-hero max-w-3xl text-balance text-foreground">
                {settings.name}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {settings.tagline}
              </p>
            </div>

            <ul
              aria-label="Ringkasan kapasitas dan lokasi villa"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-4 text-sm text-muted-foreground"
            >
              <li className="inline-flex items-center gap-2 tabular-nums">
                <BedDoubleIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                />
                <span>{settings.bedrooms} Kamar Tidur</span>
              </li>
              <li className="inline-flex items-center gap-2 tabular-nums">
                <BathIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                />
                <span>{settings.bathrooms} Kamar Mandi</span>
              </li>
              <li className="inline-flex items-center gap-2 tabular-nums">
                <UsersIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-4 text-primary"
                />
                <span>Maks. {settings.max_guests} Tamu</span>
              </li>
              {shortLocation ? (
                <li className="inline-flex items-center gap-2">
                  <MapPinIcon
                    aria-hidden={true}
                    strokeWidth={1.5}
                    className="size-4 text-primary"
                  />
                  <span>{shortLocation}</span>
                </li>
              ) : null}
            </ul>
          </div>

          {/* Foto Utama Bersih (rounded-lg, tanpa glassmorphism overlay) */}
          <div className="overflow-hidden rounded-lg border border-border bg-secondary">
            {coverPhoto ? (
              <div className="relative aspect-4/3 w-full sm:aspect-16/9">
                <Image
                  src={coverPhoto.public_url}
                  alt={coverPhoto.alt_text}
                  fill
                  priority
                  sizes="(min-width: 1200px) 1136px, (min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)"
                  className="object-cover"
                />
              </div>
            ) : (
              <div
                data-testid="hero-photo-empty-state"
                className="flex min-h-56 w-full flex-col items-center justify-center gap-4 px-6 py-10 text-center sm:min-h-64 sm:py-12"
              >
                <CameraIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-8 text-primary"
                />
                <div className="flex max-w-md flex-col gap-1.5">
                  <p className="font-serif text-2xl font-medium tracking-[-0.02em] text-foreground">
                    {settings.name}
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Foto sampul resmi sedang disiapkan oleh pengelola. Anda
                    dapat langsung mengecek ketersediaan tanggal di bawah ini
                    atau menghubungi kami via WhatsApp.
                  </p>
                </div>
                {galleryWhatsAppUrl ? (
                  <Button
                    variant="outline"
                    size="sm"
                    render={
                      <a
                        href={galleryWhatsAppUrl}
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
                    Minta Foto via WhatsApp
                  </Button>
                ) : null}
              </div>
            )}
          </div>

          {/* Quick Availability Bar */}
          <QuickAvailabilityBar
            maxGuests={settings.max_guests}
            startingPrice={startingPrice}
            maxNightsOnline={settings.max_nights_online}
            timezone={settings.timezone}
          />
        </div>
      </section>

      {/* 2. Tentang Villa (2 Kolom Asimetris) */}
      <section className="border-t border-border bg-background py-16 sm:py-24">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-14">
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="flex flex-col gap-3">
              <h2 className="type-section text-balance text-foreground">
                Tentang {settings.name}
              </h2>
              <p className="text-base leading-relaxed text-foreground/90">
                {settings.short_description}
              </p>
            </div>

            <dl className="divide-y divide-border border-y border-border text-sm">
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-muted-foreground">Model Sewa</dt>
                <dd className="text-right font-medium text-foreground">
                  Satu Unit Utuh Privat
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-muted-foreground">Kapasitas Maksimal</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {settings.max_guests} Tamu
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-muted-foreground">Ruang Tidur &amp; Mandi</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {settings.bedrooms} Kamar Tidur, {settings.bathrooms} Kamar
                  Mandi
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-muted-foreground">Jam Check-in / Out</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {settings.check_in_time} / {settings.check_out_time} {tzAbbr}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col justify-between gap-6 lg:col-span-7 lg:pt-2">
            <div className="flex max-w-[65ch] flex-col gap-5 text-base leading-8 text-muted-foreground">
              {storyParagraphs.length > 0 ? (
                storyParagraphs.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))
              ) : (
                <p>{settings.short_description}</p>
              )}
            </div>

            <div>
              <Link
                href="/galeri#informasi-menginap"
                className="inline-flex min-h-8 items-center gap-1.5 py-1.5 text-sm font-medium text-primary underline-offset-4 transition-colors duration-150 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Lihat lokasi lengkap, fasilitas &amp; kebijakan</span>
                <ArrowRightIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-4"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Fasilitas Unggulan (Daftar Hairline 2-3 Kolom — Bukan Bento Box) */}
      <section className="border-t border-border bg-secondary py-16 sm:py-24">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex max-w-xl flex-col gap-2">
              <h2 className="type-section text-foreground">
                Fasilitas Unggulan
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Seluruh fasilitas berikut tersedia eksklusif untuk rombongan
                Anda selama menginap.
              </p>
            </div>

            {facilities.length > 0 ? (
              <Link
                href="/galeri#fasilitas"
                className="inline-flex min-h-8 w-fit items-center gap-1.5 py-1.5 text-sm font-medium text-primary underline-offset-4 transition-colors duration-150 hover:underline tabular-nums focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Lihat semua fasilitas ({facilities.length})</span>
                <ArrowRightIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-4"
                />
              </Link>
            ) : null}
          </div>

          <FacilityHairlineList facilities={featuredFacilities} columns={3} />
        </div>
      </section>

      {/* 4. Pratinjau Galeri Editorial */}
      <section className="border-t border-border bg-background py-16 sm:py-24">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex max-w-xl flex-col gap-2">
              <h2 className="type-section text-foreground">
                Suasana &amp; Ruang
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Jelajahi tampilan ruang tidur, ruang keluarga, dan area luar di{" "}
                {settings.name}.
              </p>
            </div>

            <Button
              variant="outline"
              size="default"
              className="w-fit tabular-nums"
              render={<Link href="/galeri" />}
              nativeButton={false}
            >
              {gallery.length > 0
                ? `Lihat Semua Foto (${gallery.length})`
                : "Buka Halaman Galeri"}
              <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
            </Button>
          </div>

          <GalleryPreviewGrid
            photos={previewPhotos}
            totalCount={gallery.length}
            villaName={settings.name}
            galleryWhatsAppUrl={galleryWhatsAppUrl}
          />
        </div>
      </section>

      {/* 5. Ringkasan Tarif & Kebijakan */}
      <section className="border-t border-border bg-secondary py-16 sm:py-24">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col gap-6 lg:col-span-6">
            <div className="flex flex-col gap-2">
              <h2 className="type-section text-foreground">
                Tarif &amp; Ketentuan
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Tarif berlaku untuk satu unit villa penuh hingga{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {settings.max_guests} tamu
                </span>{" "}
                per malam tanpa biaya tersembunyi.
              </p>
            </div>

            <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
              <div className="flex flex-col justify-between gap-2 p-5 sm:flex-row sm:items-center">
                <div className="flex flex-col gap-0.5">
                  <span className="text-base font-medium text-foreground">
                    Tarif Hari Kerja (Weekday)
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {weekdayScheduleNote}
                  </span>
                </div>
                <p className="text-xl font-semibold text-foreground tabular-nums">
                  {formatRupiah(settings.weekday_price)}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / malam
                  </span>
                </p>
              </div>

              <div className="flex flex-col justify-between gap-2 p-5 sm:flex-row sm:items-center">
                <div className="flex flex-col gap-0.5">
                  <span className="text-base font-medium text-foreground">
                    Tarif Akhir Pekan (Weekend)
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {weekendScheduleNote}
                  </span>
                </div>
                <p className="text-xl font-semibold text-foreground tabular-nums">
                  {formatRupiah(settings.weekend_price)}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / malam
                  </span>
                </p>
              </div>

              <div className="flex flex-col justify-between gap-1.5 bg-secondary/45 px-5 py-4 text-sm sm:flex-row sm:items-center">
                <span className="text-muted-foreground">
                  Uang Muka (DP) &amp; Batas Tahan Jadwal
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  Minimal {settings.dp_percentage}% &bull; Tahan{" "}
                  {settings.hold_hours} jam
                </span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              Pada tanggal libur nasional atau peak season dapat berlaku tarif
              khusus yang akan dihitung otomatis pada halaman pemesanan.
            </p>
          </div>

          <div className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-card p-6 sm:p-8 lg:col-span-6">
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ClockIcon
                      aria-hidden={true}
                      strokeWidth={1.5}
                      className="size-3.5 text-primary"
                    />
                    Check-in
                  </span>
                  <p className="text-sm font-semibold whitespace-nowrap text-foreground tabular-nums sm:text-base">
                    Mulai {settings.check_in_time} {tzAbbr}
                  </p>
                </div>

                <div className="flex flex-col gap-1 border-l border-border pl-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ClockIcon
                      aria-hidden={true}
                      strokeWidth={1.5}
                      className="size-3.5 text-primary"
                    />
                    Check-out
                  </span>
                  <p className="text-sm font-semibold whitespace-nowrap text-foreground tabular-nums sm:text-base">
                    Maks. {settings.check_out_time} {tzAbbr}
                  </p>
                </div>
              </div>

              <Separator />

              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-semibold text-foreground">
                  Ringkasan Kebijakan Menginap
                </h3>

                {bookingPolicyPreview.length > 0 ? (
                  <ol className="flex flex-col gap-2.5 text-sm leading-relaxed text-muted-foreground">
                    {bookingPolicyPreview.map((item, index) => (
                      <li key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 text-xs font-medium text-primary tabular-nums">
                          {index + 1}.
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>
            </div>

            <div className="pt-2">
              <Link
                href="/galeri#kebijakan"
                className="inline-flex min-h-8 items-center gap-1.5 py-1.5 text-sm font-medium text-primary underline-offset-4 transition-colors duration-150 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Baca seluruh kebijakan menginap &amp; pembatalan</span>
                <ArrowRightIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="size-4"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. CTA Penutup Tenang */}
      <section className="border-t border-border bg-background py-16 sm:py-24">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex max-w-xl flex-col gap-3">
            <h2 className="type-section text-balance text-foreground">
              Rencanakan Menginap Anda
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              Lihat kalender ketersediaan terbaru secara langsung, periksa
              rincian biaya per malam, dan amankan tanggal kunjungan keluarga
              Anda di {settings.name}.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3 lg:flex-nowrap">
            <Button
              size="lg"
              render={<Link href="/booking" />}
              nativeButton={false}
            >
              Booking Sekarang
              <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
            </Button>

            <Button
              variant="outline"
              size="lg"
              render={<Link href="/cek-pesanan" prefetch={false} />}
              nativeButton={false}
            >
              Cek Status Pesanan
            </Button>

            {generalWhatsAppUrl ? (
              <Button
                variant="ghost"
                size="lg"
                render={
                  <a
                    href={generalWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                nativeButton={false}
              >
                <MessageCircleIcon data-icon="inline-start" strokeWidth={1.5} />
                WhatsApp
              </Button>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
