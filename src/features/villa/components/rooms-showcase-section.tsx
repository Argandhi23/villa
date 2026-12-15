import Image from "next/image";
import Link from "next/link";
import {
  ArrowRightIcon,
  BedDoubleIcon,
  CameraIcon,
  CheckIcon,
  ImagesIcon,
  UsersIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  PublicVillaGalleryItem,
  PublicVillaRoom,
} from "@/features/villa/types";
import { getRoomPhotos } from "@/features/villa/villa-utils";
import { formatRupiah } from "@/lib/format";

interface RoomsShowcaseSectionProps {
  rooms: PublicVillaRoom[];
  gallery: PublicVillaGalleryItem[];
  villaName: string;
}

export function RoomsShowcaseSection({
  rooms,
  gallery,
  villaName,
}: RoomsShowcaseSectionProps) {
  if (rooms.length === 0) {
    return null;
  }

  return (
    <section
      id="tipe-kamar"
      className="scroll-mt-20 border-t border-border bg-background py-14 sm:py-20"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-9 px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex max-w-2xl flex-col gap-2">
            <span className="text-xs font-semibold tracking-[0.08em] text-accent-forest uppercase">
              Daftar Tipe Kamar &amp; Tarif Resmi
            </span>
            <h2 className="type-section text-foreground">
              Pilihan Tipe Kamar di {villaName}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Pilih kamar yang sesuai kebutuhan menginap Anda. Seluruh tarif di
              bawah ini transparan per malam dengan ketersediaan real-time per
              tipe kamar.
            </p>
          </div>

          <Button
            variant="outline"
            size="default"
            className="w-fit rounded-full tabular-nums"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            Bandingkan di Kalender Booking
            <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
          </Button>
        </div>

        <div
          data-testid="rooms-catalog-grid"
          className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {rooms.map((room) => {
            const roomPhotos = getRoomPhotos(gallery, room.id);
            const cover = roomPhotos[0] ?? null;
            const hasWeekendDiff = room.weekend_price !== room.weekday_price;
            const facilityList =
              room.facilities.length > 0 ? room.facilities : room.highlights;

            return (
              <article
                key={room.id}
                data-testid={`room-card-${room.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors duration-150 hover:border-primary/40"
              >
                {/* Foto utama tipe kamar */}
                <Link
                  href={`/galeri?kamar=${room.slug}`}
                  aria-label={`Lihat foto ${room.name}`}
                  className="relative aspect-4/3 w-full overflow-hidden bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {cover ? (
                    <Image
                      src={cover.public_url}
                      alt={cover.alt_text}
                      fill
                      sizes="(min-width: 1024px) 360px, (min-width: 768px) calc(50vw - 44px), calc(100vw - 40px)"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <CameraIcon strokeWidth={1.5} className="size-7" />
                    </div>
                  )}

                  {room.unit_count > 0 ? (
                    <span className="absolute top-3 left-3 inline-flex items-center rounded-full border border-accent-forest-border bg-accent-forest-soft/95 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-accent-forest tabular-nums">
                      {room.unit_count} unit kamar
                    </span>
                  ) : null}

                  {roomPhotos.length > 0 ? (
                    <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-foreground/80 px-2.5 py-1 text-[0.6875rem] font-medium text-primary-foreground tabular-nums">
                      <ImagesIcon
                        aria-hidden="true"
                        strokeWidth={1.5}
                        className="size-3"
                      />
                      {roomPhotos.length} foto
                    </span>
                  ) : null}
                </Link>

                {/* Isi kartu kamar */}
                <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <h3 className="font-serif text-xl leading-tight font-semibold tracking-[-0.01em] text-foreground sm:text-2xl">
                        {room.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <BedDoubleIcon
                            aria-hidden="true"
                            strokeWidth={1.5}
                            className="size-3.5 text-accent-forest"
                          />
                          {room.bed_type}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <UsersIcon
                            aria-hidden="true"
                            strokeWidth={1.5}
                            className="size-3.5 text-accent-forest"
                          />
                          Maks. {room.max_guests} tamu
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-lg font-bold tracking-tight text-foreground tabular-nums">
                        {formatRupiah(room.weekday_price)}
                      </p>
                      <p className="text-[0.6875rem] text-muted-foreground">
                        per malam
                      </p>
                    </div>
                  </div>

                  {hasWeekendDiff ? (
                    <p className="text-xs text-accent-terracotta tabular-nums">
                      Akhir pekan: {formatRupiah(room.weekend_price)}/malam
                    </p>
                  ) : null}

                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {room.short_description}
                  </p>

                  {facilityList.length > 0 ? (
                    <div className="flex flex-col gap-2 border-t border-border/80 pt-3.5">
                      <p className="text-[0.6875rem] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                        Fasilitas Kamar ({facilityList.length})
                      </p>
                      <ul
                        aria-label={`Fasilitas ${room.name}`}
                        className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-foreground/90"
                      >
                        {facilityList.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-1.5 leading-snug"
                          >
                            <CheckIcon
                              aria-hidden="true"
                              strokeWidth={1.75}
                              className="mt-0.5 size-3.5 shrink-0 text-accent-forest"
                            />
                            <span className="min-w-0">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="mt-auto flex items-center gap-2 border-t border-border pt-4">
                    <Button
                      size="sm"
                      className="flex-1 rounded-full"
                      render={<Link href={`/booking?kamar=${room.slug}`} />}
                      nativeButton={false}
                    >
                      Booking Kamar
                      <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full px-3.5"
                      render={<Link href={`/galeri?kamar=${room.slug}`} />}
                      nativeButton={false}
                    >
                      Foto
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
