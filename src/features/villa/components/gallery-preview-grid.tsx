import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, CameraIcon, MessageCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublicVillaGalleryItem } from "@/features/villa/types";
import { getGalleryCategoryLabel } from "@/features/villa/villa-utils";

interface GalleryPreviewGridProps {
  photos: PublicVillaGalleryItem[];
  totalCount: number;
  villaName: string;
  galleryWhatsAppUrl: string | null;
}

export function GalleryPreviewGrid({
  photos,
  totalCount,
  villaName,
  galleryWhatsAppUrl,
}: GalleryPreviewGridProps) {
  if (photos.length === 0) {
    return (
      <div
        data-testid="home-gallery-empty-state"
        className="flex flex-col items-start justify-between gap-6 rounded-lg border border-border bg-card p-7 sm:p-9 lg:flex-row lg:items-center"
      >
        <div className="flex items-start gap-4">
          <CameraIcon
            aria-hidden={true}
            strokeWidth={1.5}
            className="mt-0.5 size-6 shrink-0 text-primary"
          />
          <div className="flex max-w-xl flex-col gap-1.5">
            <h3 className="font-serif text-2xl font-medium tracking-[-0.02em] text-foreground">
              Dokumentasi foto segera hadir
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Foto resmi ruangan dan area {villaName} sedang disiapkan oleh
              pengelola. Anda dapat melihat detail lengkap fasilitas dan
              ketentuan menginap di halaman Galeri &amp; Informasi.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="default"
            render={<Link href="/galeri" />}
            nativeButton={false}
          >
            Info &amp; Fasilitas Lengkap
            <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
          </Button>

          {galleryWhatsAppUrl ? (
            <Button
              variant="ghost"
              size="default"
              render={
                <a
                  href={galleryWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
              nativeButton={false}
            >
              <MessageCircleIcon data-icon="inline-start" strokeWidth={1.5} />
              Minta Foto via WhatsApp
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  if (photos.length === 1) {
    const single = photos[0];
    return (
      <Link
        href="/galeri"
        className="group block overflow-hidden rounded-lg border border-border bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
      >
        <div className="relative aspect-16/9 w-full overflow-hidden">
          <Image
            src={single.public_url}
            alt={single.alt_text}
            fill
            sizes="(min-width: 1200px) 1136px, (min-width: 640px) calc(100vw - 64px), calc(100vw - 40px)"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
      </Link>
    );
  }

  const [leadPhoto, ...supportingPhotos] = photos;
  const remainingCount = Math.max(0, totalCount - photos.length);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <Link
          href="/galeri"
          aria-label={`Lihat galeri foto ${villaName} — ${leadPhoto.alt_text}`}
          className="group relative aspect-4/3 overflow-hidden rounded-lg border border-border bg-secondary md:col-span-7 md:aspect-auto md:min-h-104 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
        >
          <Image
            src={leadPhoto.public_url}
            alt={leadPhoto.alt_text}
            fill
            sizes="(min-width: 1200px) 660px, (min-width: 768px) 58vw, calc(100vw - 40px)"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </Link>

        <div
          className={
            supportingPhotos.length === 1
              ? "grid grid-cols-1 gap-4 md:col-span-5"
              : "grid grid-cols-2 gap-4 md:col-span-5"
          }
        >
          {supportingPhotos.map((photo) => (
            <Link
              key={photo.id}
              href="/galeri"
              aria-label={`Lihat galeri kategori ${getGalleryCategoryLabel(photo.category)} — ${photo.alt_text}`}
              className="group relative aspect-4/3 overflow-hidden rounded-lg border border-border bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
            >
              <Image
                src={photo.public_url}
                alt={photo.alt_text}
                fill
                sizes="(min-width: 1200px) 220px, (min-width: 768px) 22vw, calc(50vw - 28px)"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </Link>
          ))}
        </div>
      </div>

      {remainingCount > 0 ? (
        <p className="text-right text-xs text-muted-foreground tabular-nums">
          +{remainingCount} foto lainnya tersedia di halaman Galeri
        </p>
      ) : null}
    </div>
  );
}
