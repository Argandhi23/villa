import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AtSignIcon,
  BathIcon,
  BedDoubleIcon,
  CalendarIcon,
  CameraIcon,
  ClockIcon,
  ImagesIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
  PhoneIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "lucide-react";
import {
  VillaBrandLockup,
  VillaLogoMark,
} from "@/components/shared/villa-logo";
import { Button } from "@/components/ui/button";
import { FacilityIcon } from "@/features/villa/facility-icon";
import { QuickAvailabilityBar } from "@/features/villa/components/quick-availability-bar";
import {
  VillaFaqAccordion,
  type VillaFaqItem,
} from "@/features/villa/components/villa-faq-accordion";
import { VillaGalleryShowcase } from "@/features/villa/components/villa-gallery-showcase";
import { WhatsAppContactForm } from "@/features/villa/components/whatsapp-contact-form";
import {
  getPublicVillaSettings,
  getPublicVillaStorefrontData,
} from "@/features/villa/queries";
import {
  buildGalleryInquiryWhatsAppUrl,
  buildGeneralInquiryWhatsAppUrl,
  buildInstagramUrl,
  extractShortLocation,
  formatWeekdayScheduleNote,
  formatWeekendScheduleNote,
  getFeaturedFacilities,
  getGalleryCategoryLabel,
  getIndonesianTimeZoneAbbr,
  getStartingNightlyPrice,
  pickDiverseRoomHighlightPhotos,
  resolveHeroAndPreviewPhotos,
  sanitizeExternalUrl,
  splitPolicyItems,
  splitTextBlocks,
} from "@/features/villa/villa-utils";
import { formatRupiah } from "@/lib/format";
import { formatWhatsappDisplay } from "@/lib/phone";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicVillaSettings();
  if (!settings) {
    return {
      title: "Villa",
      description:
        "Informasi resmi, galeri ruangan, ketersediaan tanggal, dan pemesanan langsung Villa.",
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
        <h1 className="type-hero text-foreground">Villa</h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
          Informasi properti belum tersedia saat ini. Silakan periksa kembali
          beberapa saat lagi.
        </p>
      </main>
    );
  }

  const { coverPhoto } = resolveHeroAndPreviewPhotos(gallery, 6);
  // Kartu sorotan ruangan pada panel kanan ledger (memprioritaskan variasi kategori ruangan selain cover)
  const roomHighlightPhotos = pickDiverseRoomHighlightPhotos(gallery, 5);

  const featuredFacilities = getFeaturedFacilities(facilities, 6);
  const startingPrice = getStartingNightlyPrice(settings);
  const shortLocation = extractShortLocation(settings.address);
  const storyParagraphs = splitTextBlocks(settings.full_description);
  const bookingPolicyItems = splitPolicyItems(settings.booking_policy);
  const cancellationPolicyItems = splitPolicyItems(
    settings.cancellation_policy
  );
  const bookingPolicyPreview = bookingPolicyItems.slice(0, 4);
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
  const mapsUrl = sanitizeExternalUrl(settings.maps_url);
  const instagramUrl = buildInstagramUrl(settings.instagram_handle);

  // FAQ dinamis berbasis data asli database (tanpa klaim mengarang)
  const faqItems: VillaFaqItem[] = [
    {
      id: "cara-reservasi",
      question: `Bagaimana cara melakukan pemesanan di ${settings.name}?`,
      answer: `Buka halaman Kalender & Booking, pilih tanggal check-in dan check-out yang tersedia, lalu isi data tamu. Jadwal akan ditahan otomatis selama ${settings.hold_hours} jam sambil menunggu pembayaran DP minimal ${settings.dp_percentage}% dan unggahan bukti transfer di halaman Cek Pesanan.`,
    },
    {
      id: "unit-privat-kapasitas",
      question: "Apakah villa disewakan penuh privat dan berapa kapasitasnya?",
      answer: `Ya, ${settings.name} disewakan eksklusif satu unit utuh hanya untuk rombongan Anda (tidak digabung dengan tamu lain). Tersedia ${settings.bedrooms} kamar tidur, ${settings.bathrooms} kamar mandi, dengan kapasitas maksimal ${settings.max_guests} tamu.`,
    },
    {
      id: "jam-check-in-out",
      question: "Pukul berapa waktu check-in dan check-out?",
      answer: `Waktu check-in dimulai pukul ${settings.check_in_time} ${tzAbbr} dan check-out paling lambat pukul ${settings.check_out_time} ${tzAbbr}. Untuk kebutuhan penyesuaian waktu kedatangan, silakan koordinasikan terlebih dahulu dengan pengelola melalui WhatsApp.`,
    },
    {
      id: "tarif-menginap",
      question: "Berapa tarif menginap per malam untuk hari kerja dan akhir pekan?",
      answer: `Tarif hari kerja (${weekdayScheduleNote.toLowerCase()}) adalah ${formatRupiah(settings.weekday_price)}/malam dan tarif akhir pekan (${weekendScheduleNote.toLowerCase()}) adalah ${formatRupiah(settings.weekend_price)}/malam untuk satu unit penuh. Tarif khusus hari libur atau peak season akan ditampilkan otomatis saat memilih tanggal di halaman Booking.`,
    },
    {
      id: "reschedule-batal",
      question: "Bagaimana kebijakan perubahan jadwal (reschedule) dan pembatalan?",
      answer:
        cancellationPolicyItems.length > 0
          ? cancellationPolicyItems.join(" ")
          : "Untuk pengajuan perubahan jadwal atau informasi pembatalan, silakan hubungi pengelola melalui WhatsApp dengan menyertakan kode booking Anda.",
    },
  ];

  return (
    <main className="flex flex-1 flex-col">
      {/* 1. Hero Split Editorial (Adaptasi pola split Vilarian dalam palet Linen & Earth, tanpa promo/countdown) */}
      <section className="px-5 pt-6 pb-8 sm:px-8 sm:pt-8 sm:pb-10">
        <div className="mx-auto w-full max-w-6xl">
          <div className="grid overflow-hidden rounded-3xl border border-border bg-card lg:grid-cols-12">
            {/* Kiri: Panel Editorial Bermotif Garis Tropis Tipis + Aksen Serif */}
            <div className="bg-villa-pattern-sand relative flex flex-col justify-between gap-8 p-7 sm:p-10 lg:col-span-6 lg:p-12">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/95 px-3.5 py-1 text-[0.6875rem] font-semibold tracking-[0.08em] text-primary uppercase">
                  Satu Unit Utuh Privat
                </span>
                {shortLocation ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1 text-xs font-medium text-muted-foreground">
                    <MapPinIcon
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="size-3.5 text-primary"
                    />
                    {shortLocation}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-4 py-2">
                <p className="type-editorial-accent text-balance text-foreground">
                  Tenang di Tengah Hijau
                </p>
                <p className="max-w-md font-serif text-lg leading-relaxed text-foreground/85 italic sm:text-xl">
                  &ldquo;{settings.tagline}&rdquo;
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4 text-xs text-muted-foreground sm:text-sm">
                <span className="tabular-nums">
                  {settings.bedrooms} Kamar &bull; {settings.bathrooms} Kamar
                  Mandi &bull; Maks. {settings.max_guests} Tamu
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  Mulai {formatRupiah(startingPrice)}
                  <span className="font-normal text-muted-foreground">
                    /malam
                  </span>
                </span>
              </div>
            </div>

            {/* Kanan: Foto Utama Fasad Villa Bersih & Jernih */}
            <div className="relative min-h-[280px] bg-secondary sm:min-h-[380px] lg:col-span-6 lg:min-h-[450px]">
              {coverPhoto ? (
                <>
                  <Image
                    src={coverPhoto.public_url}
                    alt={coverPhoto.alt_text}
                    fill
                    priority
                    sizes="(min-width: 1200px) 600px, (min-width: 1024px) 50vw, calc(100vw - 40px)"
                    className="object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-foreground/35 to-transparent" />
                  <div className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-primary/95 px-3.5 py-1.5 text-xs font-medium text-primary-foreground">
                    <VillaLogoMark variant="plain" className="size-4" />
                    <span>{settings.name}</span>
                  </div>
                </>
              ) : (
                <div
                  data-testid="hero-photo-empty-state"
                  className="flex h-full min-h-[280px] w-full flex-col items-center justify-center gap-4 px-6 py-10 text-center"
                >
                  <CameraIcon
                    aria-hidden={true}
                    strokeWidth={1.5}
                    className="size-8 text-primary"
                  />
                  <div className="flex max-w-sm flex-col gap-1.5">
                    <p className="text-lg font-semibold text-foreground">
                      {settings.name}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Foto sampul resmi sedang disiapkan oleh pengelola. Anda
                      tetap dapat memeriksa jadwal tersedia secara langsung.
                    </p>
                  </div>
                  {galleryWhatsAppUrl ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full"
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
          </div>
        </div>
      </section>

      {/* 2. Brand Ledger + Strip Sorotan Ruangan (Pola ikonik Vilarian disesuaikan 1 villa) */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto grid w-full max-w-[1320px] lg:grid-cols-12">
          {/* Kiri: Ledger Bergaris Hairline */}
          <div className="flex min-w-0 flex-col divide-y divide-border lg:col-span-6 lg:border-r lg:border-border">
            <div className="px-5 py-6 sm:px-8 lg:px-10">
              <h1 className="sr-only">
                {settings.name} — Sewa Villa Privat di{" "}
                {shortLocation || "Indonesia"}
              </h1>
              <VillaBrandLockup
                name={settings.name}
                size="lg"
                markVariant="plain"
                className="[&_svg]:text-primary"
              />
            </div>

            <div className="px-5 py-3.5 sm:px-8 lg:px-10">
              <ul
                aria-label="Ringkasan kapasitas dan spesifikasi villa"
                className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground"
              >
                <li className="inline-flex items-center gap-1.5 tabular-nums">
                  <BedDoubleIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-4 text-primary"
                  />
                  <span>{settings.bedrooms} Kamar Tidur</span>
                </li>
                <li className="inline-flex items-center gap-1.5 tabular-nums">
                  <BathIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-4 text-primary"
                  />
                  <span>{settings.bathrooms} Kamar Mandi</span>
                </li>
                <li className="inline-flex items-center gap-1.5 tabular-nums">
                  <UsersIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-4 text-primary"
                  />
                  <span>Maks. {settings.max_guests} Tamu</span>
                </li>
              </ul>
            </div>

            <div className="flex-1 px-5 py-6 sm:px-8 lg:px-10">
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {settings.short_description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 px-5 py-5 sm:px-8 lg:px-10">
              <Button
                size="default"
                className="rounded-full px-5"
                render={<Link href="/galeri" />}
                nativeButton={false}
              >
                <ImagesIcon data-icon="inline-start" strokeWidth={1.5} />
                Lihat Semua Foto
              </Button>

              <Button
                variant="outline"
                size="default"
                className="rounded-full px-5"
                render={<Link href="/booking" />}
                nativeButton={false}
              >
                <CalendarIcon data-icon="inline-start" strokeWidth={1.5} />
                Cek Ketersediaan
              </Button>
            </div>
          </div>

          {/* Kanan: Panel Motif Tropis + Kartu Sorotan Ruangan Horizontal */}
          <div className="bg-villa-pattern flex min-w-0 items-center overflow-hidden border-t border-border p-5 sm:p-8 lg:col-span-6 lg:border-t-0">
            {roomHighlightPhotos.length > 0 ? (
              <div className="flex w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
                {roomHighlightPhotos.map((photo) => {
                  const categoryLabel = getGalleryCategoryLabel(photo.category);
                  return (
                    <Link
                      key={photo.id}
                      href={`/galeri?kategori=${photo.category}`}
                      className="group relative aspect-[4/5] w-[220px] shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40 sm:w-[240px]"
                    >
                      <Image
                        src={photo.public_url}
                        alt={photo.alt_text}
                        fill
                        sizes="240px"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/15 to-transparent" />

                      <span
                        aria-hidden="true"
                        className="absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-full bg-card/90 text-foreground transition-colors duration-150 group-hover:bg-primary group-hover:text-primary-foreground"
                      >
                        <ArrowUpRightIcon strokeWidth={1.75} className="size-4" />
                      </span>

                      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-4 text-primary-foreground">
                        <span className="font-serif text-xl leading-tight font-semibold tracking-[-0.01em]">
                          {categoryLabel}
                        </span>
                        <span className="line-clamp-2 text-xs leading-snug text-primary-foreground/85">
                          {photo.caption?.trim() || photo.alt_text}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card/90 p-8 text-center">
                <CameraIcon
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="size-6 text-primary"
                />
                <p className="text-sm font-medium text-foreground">
                  Sorotan Ruangan {settings.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  Foto ruangan yang diunggah pengelola akan tampil otomatis di
                  sini.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Quick Availability Bar khusus Mobile (< md) agar bebas duplikasi dengan floating dock desktop */}
      <section className="px-5 pt-8 sm:px-8 md:hidden">
        <div className="mx-auto w-full max-w-6xl">
          <QuickAvailabilityBar
            maxGuests={settings.max_guests}
            startingPrice={startingPrice}
            maxNightsOnline={settings.max_nights_online}
            timezone={settings.timezone}
          />
        </div>
      </section>

      {/* 3. Eksplorasi Ruangan & Galeri Villa (Mengganti katalog multi-villa menjadi eksplorasi 1 villa + lightbox) */}
      <section className="bg-background py-14 sm:py-20">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex max-w-2xl flex-col gap-2">
              <h2 className="type-section text-foreground">
                Eksplorasi Ruangan &amp; Galeri
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Jelajahi setiap sudut {settings.name} mulai dari fasad, kolam
                renang privat, ruang keluarga, kamar tidur, dapur, hingga taman.
              </p>
            </div>

            <Button
              variant="outline"
              size="default"
              className="w-fit rounded-full tabular-nums"
              render={<Link href="/galeri" />}
              nativeButton={false}
            >
              Lihat Halaman Galeri &amp; Info
              <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
            </Button>
          </div>

          <VillaGalleryShowcase
            photos={gallery}
            villaName={settings.name}
            galleryWhatsAppUrl={galleryWhatsAppUrl}
            columns={4}
          />
        </div>
      </section>

      {/* 4. Fasilitas Unggulan (Pola kartu bersih ala Vilarian — ikon monokrom polos tanpa kotak warna) */}
      <section className="border-t border-border bg-secondary/45 py-14 sm:py-20">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 sm:px-8">
          <div className="mx-auto flex max-w-2xl flex-col items-center gap-2 text-center">
            <h2 className="type-section text-foreground">
              Semua yang Anda Butuhkan untuk Menginap Nyaman
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Seluruh fasilitas berikut tersedia eksklusif bagi rombongan Anda
              selama menginap di {settings.name}.
            </p>
          </div>

          {featuredFacilities.length > 0 ? (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredFacilities.map((facility) => (
                <li
                  key={facility.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6 transition-colors duration-150 hover:border-primary/35"
                >
                  <FacilityIcon
                    name={facility.icon_name}
                    className="size-6 shrink-0 text-primary"
                  />
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-base font-semibold tracking-tight text-foreground">
                      {facility.name}
                    </h3>
                    {facility.description ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {facility.description}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              Daftar fasilitas sedang diperbarui oleh pengelola.
            </p>
          )}

          {facilities.length > featuredFacilities.length ? (
            <div className="flex justify-center">
              <Button
                variant="outline"
                size="default"
                className="rounded-full tabular-nums"
                render={<Link href="/galeri#fasilitas" />}
                nativeButton={false}
              >
                Lihat Semua Fasilitas ({facilities.length})
                <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      {/* 5. Tarif Transparan & Ringkasan Kebijakan (Pita dot-matrix khas Vilarian menggantikan ulasan palsu) */}
      <section className="border-t border-border bg-background">
        <div className="bg-villa-dots flex justify-center px-5 py-8 sm:px-8 sm:py-10">
          <div className="rounded-2xl border border-dashed border-border bg-card px-7 py-3.5 text-center">
            <h2 className="type-section text-foreground">
              Tarif Transparan &amp; Kebijakan
            </h2>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 pt-4 pb-16 sm:px-8 sm:pb-20">
          {/* 3 Kartu Tarif & Ketentuan Utama (Data asli DB) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <article className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold tracking-[0.06em] text-primary uppercase">
                  Hari Kerja (Weekday)
                </span>
                <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {formatRupiah(settings.weekday_price)}
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}
                    / malam
                  </span>
                </p>
              </div>
              <div className="flex flex-col gap-1 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                <p>{weekdayScheduleNote}</p>
                <p className="tabular-nums">
                  Berlaku untuk 1 unit villa penuh hingga {settings.max_guests}{" "}
                  tamu.
                </p>
              </div>
            </article>

            <article className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold tracking-[0.06em] text-accent-terracotta uppercase">
                  Akhir Pekan (Weekend)
                </span>
                <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {formatRupiah(settings.weekend_price)}
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}
                    / malam
                  </span>
                </p>
              </div>
              <div className="flex flex-col gap-1 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                <p>{weekendScheduleNote}</p>
                <p>
                  Tarif khusus libur nasional atau peak season dihitung otomatis
                  di kalender booking.
                </p>
              </div>
            </article>

            <article className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold tracking-[0.06em] text-primary uppercase">
                  Waktu &amp; Pembayaran DP
                </span>
                <dl className="mt-1 flex flex-col gap-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Check-in</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      Mulai {settings.check_in_time} {tzAbbr}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Check-out</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      Maks. {settings.check_out_time} {tzAbbr}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">DP Minimal</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      {settings.dp_percentage}% (Tahan {settings.hold_hours}{" "}
                      jam)
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="border-t border-border pt-3">
                <Link
                  href="/booking"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                >
                  <span>Hitung estimasi biaya di kalender</span>
                  <ArrowRightIcon strokeWidth={1.75} className="size-3.5" />
                </Link>
              </div>
            </article>
          </div>

          {/* Cerita Villa + Ringkasan Kebijakan Menginap */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:col-span-7">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <ShieldCheckIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-5 text-primary"
                  />
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">
                    Tentang {settings.name}
                  </h3>
                </div>

                <div className="flex flex-col gap-4 text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">
                  {storyParagraphs.length > 0 ? (
                    storyParagraphs.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))
                  ) : (
                    <p>{settings.short_description}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="default"
                  className="rounded-full px-5"
                  render={<Link href="/booking" />}
                  nativeButton={false}
                >
                  Booking Sekarang
                  <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                </Button>
                <Button
                  variant="outline"
                  size="default"
                  className="rounded-full px-5"
                  render={<Link href="/cek-pesanan" prefetch={false} />}
                  nativeButton={false}
                >
                  Cek Status Pesanan
                </Button>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-secondary/50 p-6 sm:p-8 lg:col-span-5">
              <div className="flex flex-col gap-4">
                <h3 className="text-lg font-semibold tracking-tight text-foreground">
                  Ringkasan Kebijakan Menginap
                </h3>

                {bookingPolicyPreview.length > 0 ? (
                  <ol className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
                    {bookingPolicyPreview.map((item, index) => (
                      <li key={index} className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-card text-xs font-semibold text-primary tabular-nums">
                          {index + 1}
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Ketentuan menginap lengkap dapat dilihat pada halaman
                    informasi.
                  </p>
                )}
              </div>

              <div className="border-t border-border pt-4">
                <Link
                  href="/galeri#kebijakan"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                >
                  <span>Baca kebijakan lengkap &amp; pembatalan</span>
                  <ArrowRightIcon strokeWidth={1.5} className="size-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Pertanyaan Umum (FAQ Accordion + Kartu Bantuan ala Vilarian) */}
      <section className="border-t border-border bg-secondary/35 py-14 sm:py-20">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <VillaFaqAccordion
            items={faqItems}
            whatsappUrl={generalWhatsAppUrl}
            contactEmail={settings.contact_email}
          />
        </div>
      </section>

      {/* 7. Informasi Kontak & Form "Hubungi Kami" (Direct WhatsApp Composer ala Vilarian) */}
      <section
        id="hubungi-kami"
        className="scroll-mt-20 border-t border-border bg-background py-14 sm:py-20"
      >
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 sm:px-8 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* Kiri: Identitas + Kartu Informasi Kontak + Pill Ikuti Kami */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="flex flex-col gap-2">
              <VillaBrandLockup
                name={settings.name}
                size="lg"
                markVariant="plain"
                className="[&_svg]:text-primary"
              />
              <p className="text-sm text-muted-foreground">
                {settings.tagline}
              </p>
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
              <h2 className="text-base font-semibold text-foreground">
                Informasi Kontak
              </h2>

              <ul className="flex flex-col gap-4 text-sm">
                <li className="flex items-start gap-3">
                  <MapPinIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="mt-0.5 size-4 shrink-0 text-primary"
                  />
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-foreground">
                      Alamat Villa
                    </span>
                    <span className="leading-relaxed text-muted-foreground">
                      {settings.address}
                    </span>
                    {mapsUrl ? (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        <span>Buka di Google Maps</span>
                        <ArrowUpRightIcon
                          strokeWidth={1.5}
                          className="size-3.5"
                        />
                      </a>
                    ) : null}
                  </div>
                </li>

                {settings.contact_email ? (
                  <li className="flex items-start gap-3">
                    <MailIcon
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="mt-0.5 size-4 shrink-0 text-primary"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-foreground">Email</span>
                      <a
                        href={`mailto:${settings.contact_email}`}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {settings.contact_email}
                      </a>
                    </div>
                  </li>
                ) : null}

                <li className="flex items-start gap-3">
                  <PhoneIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="mt-0.5 size-4 shrink-0 text-primary"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-foreground">
                      WhatsApp Pengelola
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {formatWhatsappDisplay(settings.whatsapp_number)}
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <ClockIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="mt-0.5 size-4 shrink-0 text-primary"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-foreground">
                      Jam Check-in &amp; Check-out
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      Check-in mulai {settings.check_in_time} {tzAbbr} &bull;
                      Check-out maks. {settings.check_out_time} {tzAbbr}
                    </span>
                  </div>
                </li>
              </ul>
            </div>

            {(settings.instagram_handle && instagramUrl) ||
            generalWhatsAppUrl ||
            mapsUrl ? (
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-semibold text-foreground">
                  Ikuti &amp; Terhubung
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {settings.instagram_handle && instagramUrl ? (
                    <a
                      href={instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-foreground transition-colors duration-150 hover:bg-secondary"
                    >
                      <AtSignIcon
                        strokeWidth={1.5}
                        className="size-3.5 text-primary"
                      />
                      <span>{settings.instagram_handle}</span>
                    </a>
                  ) : null}

                  {generalWhatsAppUrl ? (
                    <a
                      href={generalWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-foreground tabular-nums transition-colors duration-150 hover:bg-secondary"
                    >
                      <MessageCircleIcon
                        strokeWidth={1.5}
                        className="size-3.5 text-primary"
                      />
                      <span>
                        {formatWhatsappDisplay(settings.whatsapp_number)}
                      </span>
                    </a>
                  ) : null}

                  {mapsUrl ? (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-foreground transition-colors duration-150 hover:bg-secondary"
                    >
                      <MapPinIcon
                        strokeWidth={1.5}
                        className="size-3.5 text-primary"
                      />
                      <span>Google Maps</span>
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Kanan: Form Hubungi Kami -> langsung susun & buka WhatsApp */}
          <div className="lg:col-span-7">
            <WhatsAppContactForm
              villaName={settings.name}
              whatsappNumber={settings.whatsapp_number}
              maxGuests={settings.max_guests}
            />
          </div>
        </div>
      </section>
    </main>
  );
}
