"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  CameraIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExpandIcon,
  MessageCircleIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  GalleryFilterValue,
  PublicVillaGalleryItem,
} from "@/features/villa/types";
import {
  buildActiveGalleryCategories,
  filterGalleryPhotos,
  getGalleryCategoryLabel,
} from "@/features/villa/villa-utils";

interface VillaGalleryShowcaseProps {
  photos: PublicVillaGalleryItem[];
  villaName: string;
  galleryWhatsAppUrl: string | null;
}

const SWIPE_THRESHOLD_PX = 48;

export function VillaGalleryShowcase({
  photos,
  villaName,
  galleryWhatsAppUrl,
}: VillaGalleryShowcaseProps) {
  const categoryTabs = useMemo(
    () => buildActiveGalleryCategories(photos),
    [photos]
  );

  const [selectedCategory, setSelectedCategory] =
    useState<GalleryFilterValue>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const activeCategory: GalleryFilterValue = categoryTabs.some(
    (tab) => tab.value === selectedCategory
  )
    ? selectedCategory
    : "all";

  const visiblePhotos = useMemo(
    () => filterGalleryPhotos(photos, activeCategory),
    [photos, activeCategory]
  );

  const isLightboxOpen =
    lightboxIndex !== null &&
    lightboxIndex >= 0 &&
    lightboxIndex < visiblePhotos.length;

  const currentPhoto = isLightboxOpen ? visiblePhotos[lightboxIndex] : null;
  const canNavigate = visiblePhotos.length > 1;

  const handleCloseLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const handlePreviousPhoto = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || visiblePhotos.length <= 1) {
        return prev;
      }
      return (prev - 1 + visiblePhotos.length) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  const handleNextPhoto = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || visiblePhotos.length <= 1) {
        return prev;
      }
      return (prev + 1) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  useEffect(() => {
    if (!isLightboxOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        handlePreviousPhoto();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleNextPhoto();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLightboxOpen, handleNextPhoto, handlePreviousPhoto]);

  if (photos.length === 0) {
    return (
      <div
        data-testid="gallery-empty-state"
        className="flex flex-col items-start gap-4 rounded-lg border border-border bg-card p-7 sm:p-10"
      >
        <CameraIcon
          aria-hidden={true}
          strokeWidth={1.5}
          className="size-7 text-primary"
        />
        <div className="flex max-w-xl flex-col gap-1.5">
          <h2 className="font-serif text-2xl font-medium tracking-[-0.02em] text-foreground">
            Galeri foto sedang dipersiapkan
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Belum ada foto ruangan yang diunggah untuk {villaName} saat ini.
            Anda tetap dapat melihat daftar lengkap fasilitas, jam menginap, dan
            ketentuan di bawah ini, atau meminta dokumentasi terbaru langsung
            kepada pengelola.
          </p>
        </div>

        {galleryWhatsAppUrl ? (
          <Button
            variant="outline"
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
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Tabs
        value={activeCategory}
        onValueChange={(nextValue) => {
          setSelectedCategory(nextValue as GalleryFilterValue);
          setLightboxIndex(null);
        }}
      >
        <div className="overflow-x-auto pb-1">
          <TabsList
            variant="line"
            aria-label="Filter kategori foto ruangan"
            className="w-max min-w-full justify-start gap-2"
          >
            {categoryTabs.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="flex-none px-3 py-2 text-sm"
              >
                <span>{tab.label}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  ({tab.count})
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {categoryTabs.map((tab) => {
          const tabPhotos = filterGalleryPhotos(photos, tab.value);

          return (
            <TabsContent key={tab.value} value={tab.value} className="mt-4">
              <div
                data-testid="gallery-photo-grid"
                className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {tabPhotos.map((photo, index) => {
                  const categoryLabel = getGalleryCategoryLabel(photo.category);
                  const captionText = photo.caption?.trim() || photo.alt_text;

                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setLightboxIndex(index)}
                      aria-label={`Buka foto ${captionText} (${categoryLabel})`}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors duration-150 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
                    >
                      <div className="relative aspect-4/3 w-full overflow-hidden bg-secondary">
                        <Image
                          src={photo.public_url}
                          alt={photo.alt_text}
                          fill
                          sizes="(min-width: 1024px) 368px, (min-width: 640px) calc(50vw - 44px), calc(100vw - 40px)"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </div>

                      <div className="flex items-start justify-between gap-3 border-t border-border px-4 py-3">
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-xs font-medium text-muted-foreground">
                            {categoryLabel}
                          </span>
                          <span className="line-clamp-2 text-sm text-foreground">
                            {captionText}
                          </span>
                        </div>
                        <ExpandIcon
                          aria-hidden={true}
                          strokeWidth={1.5}
                          className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-foreground"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>

      {/* Lightbox Aksesibel (Keyboard ArrowLeft/ArrowRight/Escape + Swipe + Tombol Tutup) */}
      <Dialog
        open={isLightboxOpen}
        onOpenChange={(open) => {
          if (!open) {
            handleCloseLightbox();
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          data-testid="gallery-lightbox"
          className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden bg-card p-0 text-foreground sm:max-w-5xl"
        >
          {currentPhoto ? (
            <>
              <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <DialogTitle className="truncate text-sm font-medium">
                    {getGalleryCategoryLabel(currentPhoto.category)}
                  </DialogTitle>
                  <DialogDescription className="shrink-0 text-xs tabular-nums">
                    {(lightboxIndex ?? 0) + 1} / {visiblePhotos.length}
                  </DialogDescription>
                </div>

                <DialogClose
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Tutup pratinjau foto"
                    />
                  }
                >
                  <XIcon data-icon="inline-start" strokeWidth={1.5} />
                  Tutup
                </DialogClose>
              </div>

              <div
                className="relative flex min-h-72 flex-1 items-center justify-center bg-secondary/70 p-3 sm:min-h-112 sm:p-6"
                onTouchStart={(event) => {
                  touchStartXRef.current =
                    event.changedTouches[0]?.clientX ?? null;
                }}
                onTouchEnd={(event) => {
                  const startX = touchStartXRef.current;
                  const endX = event.changedTouches[0]?.clientX ?? null;
                  touchStartXRef.current = null;
                  if (startX === null || endX === null || !canNavigate) {
                    return;
                  }
                  const deltaX = endX - startX;
                  if (deltaX >= SWIPE_THRESHOLD_PX) {
                    handlePreviousPhoto();
                  } else if (deltaX <= -SWIPE_THRESHOLD_PX) {
                    handleNextPhoto();
                  }
                }}
              >
                <div className="relative h-[55dvh] max-h-160 w-full">
                  <Image
                    src={currentPhoto.public_url}
                    alt={currentPhoto.alt_text}
                    fill
                    priority
                    sizes="(min-width: 1024px) 960px, calc(100vw - 48px)"
                    className="object-contain"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-border bg-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-sm leading-relaxed text-foreground">
                  {currentPhoto.caption?.trim() || currentPhoto.alt_text}
                </p>

                {canNavigate ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePreviousPhoto}
                      aria-label="Foto sebelumnya"
                    >
                      <ChevronLeftIcon
                        data-icon="inline-start"
                        strokeWidth={1.5}
                      />
                      Sebelumnya
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleNextPhoto}
                      aria-label="Foto berikutnya"
                    >
                      Berikutnya
                      <ChevronRightIcon
                        data-icon="inline-end"
                        strokeWidth={1.5}
                      />
                    </Button>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
