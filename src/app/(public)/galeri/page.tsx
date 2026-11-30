import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AtSignIcon,
  MailIcon,
  MapPinIcon,
  MessageCircleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { FacilityIcon } from "@/features/villa/facility-icon";
import { PublicSubpageHeader } from "@/features/villa/components/public-subpage-header";
import {
  VillaGalleryShowcase,
  VillaGalleryShowcaseWithQuery,
} from "@/features/villa/components/villa-gallery-showcase";
import {
  getPublicVillaSettings,
  getPublicVillaStorefrontData,
} from "@/features/villa/queries";
import {
  buildGalleryInquiryWhatsAppUrl,
  buildGeneralInquiryWhatsAppUrl,
  buildInstagramUrl,
  formatWeekendScheduleNote,
  getIndonesianTimeZoneAbbr,
  sanitizeExternalUrl,
  splitPolicyItems,
} from "@/features/villa/villa-utils";
import { formatRupiah } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicVillaSettings();
  const villaName = settings?.name ?? "Villa";

  return {
    title: "Informasi & Galeri",
    description: `Jelajahi galeri foto ruangan, daftar lengkap fasilitas, jam check-in dan check-out, lokasi, serta kebijakan menginap di ${villaName}.`,
  };
}

export default async function GaleriPage() {
  const { settings, facilities, gallery } =
    await getPublicVillaStorefrontData();

  if (!settings) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-4 px-5 py-20 sm:px-8">
        <h1 className="type-hero text-foreground">Informasi &amp; Galeri</h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
          Informasi properti belum tersedia saat ini. Silakan periksa kembali
          beberapa saat lagi.
        </p>
      </main>
    );
  }

  const mapsUrl = sanitizeExternalUrl(settings.maps_url);
  const instagramUrl = buildInstagramUrl(settings.instagram_handle);
  const generalWhatsAppUrl = buildGeneralInquiryWhatsAppUrl(
    settings.whatsapp_number,
    settings.name
  );
  const galleryWhatsAppUrl = buildGalleryInquiryWhatsAppUrl(
    settings.whatsapp_number,
    settings.name
  );
  const tzAbbr = getIndonesianTimeZoneAbbr(settings.timezone);
  const weekendScheduleNote = formatWeekendScheduleNote(
    settings.weekend_nights
  );
  const bookingPolicyItems = splitPolicyItems(settings.booking_policy);
  const cancellationPolicyItems = splitPolicyItems(
    settings.cancellation_policy
  );

  return (
    <main className="flex flex-1 flex-col">
      {/* Header Halaman Bermotif Garis Tropis Tipis khas Vilarian */}
      <PublicSubpageHeader
        title="Galeri Foto & Informasi"
        description={`Lihat seluruh koleksi foto ruangan, fasilitas eksklusif, tarif, lokasi, dan ketentuan menginap di ${settings.name}.`}
        metaPills={[
          `${settings.bedrooms} Kamar Tidur`,
          `${settings.bathrooms} Kamar Mandi`,
          `Maks. ${settings.max_guests} Tamu`,
          `${gallery.length} Foto Ruangan`,
        ]}
        actions={
          <Button
            size="sm"
            className="rounded-full px-4"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            Cek Ketersediaan &amp; Booking
            <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
          </Button>
        }
      />

      {/* Galeri Foto Interaktif dengan Pill Kategori & Lightbox */}
      <section className="bg-background py-10 sm:py-14">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <Suspense
            fallback={
              <VillaGalleryShowcase
                photos={gallery}
                villaName={settings.name}
                galleryWhatsAppUrl={galleryWhatsAppUrl}
                columns={3}
              />
            }
          >
            <VillaGalleryShowcaseWithQuery
              photos={gallery}
              villaName={settings.name}
              galleryWhatsAppUrl={galleryWhatsAppUrl}
              columns={3}
            />
          </Suspense>
        </div>
      </section>

      {/* Daftar Lengkap Seluruh Fasilitas Aktif */}
      <section
        id="fasilitas"
        className="scroll-mt-20 border-t border-border bg-secondary/45 py-14 sm:py-20"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 sm:px-8">
          <div className="flex flex-col gap-2">
            <h2 className="type-section text-foreground">
              Seluruh Fasilitas Villa
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground tabular-nums sm:text-base">
              {facilities.length > 0
                ? `${facilities.length} fasilitas aktif tersedia eksklusif untuk kenyamanan rombongan Anda selama masa menginap.`
                : "Daftar fasilitas aktif belum ditambahkan."}
            </p>
          </div>

          {facilities.length > 0 ? (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {facilities.map((facility) => (
                <li
                  key={facility.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6"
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
            <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
              Daftar fasilitas sedang diperbarui oleh pengelola.
            </p>
          )}
        </div>
      </section>

      {/* Waktu Check-in/Out, Tarif & Lokasi */}
      <section
        id="informasi-menginap"
        className="scroll-mt-20 border-t border-border bg-background py-14 sm:py-20"
      >
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 sm:px-8 lg:grid-cols-12 lg:gap-8">
          <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:col-span-6">
            <div className="flex flex-col gap-1.5">
              <h2 className="type-section text-foreground">
                Waktu, Kapasitas &amp; Tarif
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Detail operasional standar untuk penyewaan seluruh unit{" "}
                {settings.name}.
              </p>
            </div>

            <dl className="divide-y divide-border border-y border-border text-sm">
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">Jam Check-in</dt>
                <dd className="shrink-0 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                  Mulai pukul {settings.check_in_time} {tzAbbr}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">Jam Check-out</dt>
                <dd className="shrink-0 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                  Paling lambat pukul {settings.check_out_time} {tzAbbr}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">Kapasitas Maksimal</dt>
                <dd className="shrink-0 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                  {settings.max_guests} Tamu
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">
                  Kamar Tidur &amp; Mandi
                </dt>
                <dd className="shrink-0 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                  {settings.bedrooms} Kamar Tidur &bull; {settings.bathrooms}{" "}
                  Kamar Mandi
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">
                  Tarif Hari Kerja (Weekday)
                </dt>
                <dd className="shrink-0 text-right font-semibold whitespace-nowrap text-foreground tabular-nums">
                  {formatRupiah(settings.weekday_price)} / malam
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">
                  Tarif Akhir Pekan ({weekendScheduleNote})
                </dt>
                <dd className="shrink-0 text-right font-semibold whitespace-nowrap text-foreground tabular-nums">
                  {formatRupiah(settings.weekend_price)} / malam
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">
                  Minimal DP &amp; Tahan Jadwal
                </dt>
                <dd className="shrink-0 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                  {settings.dp_percentage}% &bull; {settings.hold_hours} jam
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:col-span-6">
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <h2 className="type-section text-foreground">
                  Lokasi &amp; Kontak
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Gunakan tautan peta di bawah untuk petunjuk arah menuju lokasi{" "}
                  {settings.name}.
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/45 p-4 text-sm leading-relaxed text-foreground">
                <MapPinIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="mt-0.5 size-4 shrink-0 text-primary"
                />
                <p>{settings.address}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {mapsUrl ? (
                  <Button
                    variant="default"
                    size="default"
                    className="rounded-full px-5"
                    render={
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                    nativeButton={false}
                  >
                    Buka di Google Maps
                    <ArrowUpRightIcon
                      data-icon="inline-end"
                      strokeWidth={1.5}
                    />
                  </Button>
                ) : null}

                {generalWhatsAppUrl ? (
                  <Button
                    variant="outline"
                    size="default"
                    className="rounded-full px-5"
                    render={
                      <a
                        href={generalWhatsAppUrl}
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
                ) : null}
              </div>
            </div>

            {settings.contact_email ||
            (settings.instagram_handle && instagramUrl) ? (
              <div className="flex flex-col gap-4">
                <Separator />
                <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                  {settings.contact_email ? (
                    <li>
                      <a
                        href={`mailto:${settings.contact_email}`}
                        className="inline-flex min-h-7 items-center gap-2.5 py-1 transition-colors duration-150 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <MailIcon
                          aria-hidden={true}
                          strokeWidth={1.5}
                          className="size-4 text-primary"
                        />
                        <span>{settings.contact_email}</span>
                      </a>
                    </li>
                  ) : null}

                  {settings.instagram_handle && instagramUrl ? (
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
                          className="size-4 text-primary"
                        />
                        <span>{settings.instagram_handle}</span>
                      </a>
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Kebijakan Menginap & Pembatalan */}
      <section
        id="kebijakan"
        className="scroll-mt-20 border-t border-border bg-secondary/45 py-14 sm:py-20"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 sm:px-8">
          <div className="flex max-w-2xl flex-col gap-2">
            <h2 className="type-section text-foreground">
              Kebijakan Menginap &amp; Pembatalan
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Mohon membaca ketentuan berikut sebelum mengajukan pemesanan agar
              waktu menginap berjalan lancar dan nyaman.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
              <h3 className="text-base font-semibold text-foreground">
                Kebijakan Pemesanan &amp; Menginap
              </h3>
              {bookingPolicyItems.length > 0 ? (
                <ol className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
                  {bookingPolicyItems.map((item, index) => (
                    <li key={index} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-xs font-semibold text-primary tabular-nums">
                        {index + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Kebijakan pemesanan belum tersedia.
                </p>
              )}
            </article>

            <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
              <h3 className="text-base font-semibold text-foreground">
                Kebijakan Perubahan Jadwal &amp; Pembatalan
              </h3>
              {cancellationPolicyItems.length > 0 ? (
                <ol className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
                  {cancellationPolicyItems.map((item, index) => (
                    <li key={index} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-xs font-semibold text-primary tabular-nums">
                        {index + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Kebijakan pembatalan belum tersedia.
                </p>
              )}
            </article>
          </div>
        </div>
      </section>

      {/* CTA Akhir Bermotif Halus */}
      <section className="border-t border-border bg-background py-14 sm:py-16">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="bg-villa-pattern-sand flex flex-col justify-between gap-6 rounded-3xl border border-border p-7 sm:p-10 lg:flex-row lg:items-center">
            <div className="flex max-w-xl flex-col gap-2">
              <h2 className="type-section text-foreground">
                Siap Menentukan Tanggal Menginap?
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Cek kalender ketersediaan terbaru dan ajukan pemesanan langsung
                tanpa perantara.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                className="rounded-full px-6"
                render={<Link href="/booking" />}
                nativeButton={false}
              >
                Booking Sekarang
                <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="rounded-full bg-card px-6"
                render={<Link href="/cek-pesanan" prefetch={false} />}
                nativeButton={false}
              >
                Cek Pesanan
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
