"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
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
const HORIZONTAL_DOMINANCE_RATIO = 1.25;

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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const activeCategory: GalleryFilterValue = categoryTabs.some(
    (tab) => tab.value === selectedCategory
  )
    ? selectedCategory
    : "all";

  const visiblePhotos = useMemo(
    () => filterGalleryPhotos(photos, activeCategory),
    [photos, activeCategory]
  );

  const safeIndex =
    visiblePhotos.length > 0
      ? Math.min(Math.max(0, lightboxIndex), visiblePhotos.length - 1)
      : 0;
  const isLightboxOpen = lightboxOpen && visiblePhotos.length > 0;
  const displayedPhoto =
    visiblePhotos.length > 0 ? visiblePhotos[safeIndex] : null;
  const canNavigate = visiblePhotos.length > 1;

  const handleOpenLightbox = useCallback((index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setLightboxOpen(false);
  }, []);

  const handlePreviousPhoto = useCallback(() => {
    setLightboxIndex((prev) => {
      if (visiblePhotos.length <= 1) {
        return 0;
      }
      const current = Math.min(Math.max(0, prev), visiblePhotos.length - 1);
      return (current - 1 + visiblePhotos.length) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  const handleNextPhoto = useCallback(() => {
    setLightboxIndex((prev) => {
      if (visiblePhotos.length <= 1) {
        return 0;
      }
      const current = Math.min(Math.max(0, prev), visiblePhotos.length - 1);
      return (current + 1) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  // Base UI DialogPopup memanggil event.stopPropagation() untuk COMPOSITE_KEYS (ArrowLeft/ArrowRight/Home/End)
  // sehingga handler navigasi keyboard wajib dipasang langsung pada DialogContent, bukan window bubble listener.
  const handleDialogKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (
        !canNavigate ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        handlePreviousPhoto();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleNextPhoto();
      } else if (event.key === "Home") {
        event.preventDefault();
        setLightboxIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        setLightboxIndex(visiblePhotos.length - 1);
      }
    },
    [canNavigate, handleNextPhoto, handlePreviousPhoto, visiblePhotos.length]
  );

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
          setLightboxOpen(false);
          setLightboxIndex(0);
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
                <span>{tab.label}</span>{" "}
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
                      onClick={() => handleOpenLightbox(index)}
                      aria-label={`Buka foto ${captionText} (${categoryLabel})`}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors duration-150 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
                    >
                      <div className="relative aspect-4/3 w-full overflow-hidden bg-secondary">
                        <Image
                          src={photo.public_url}
                          alt={photo.alt_text}
                          fill
                          priority={index === 0}
                          loading={index > 0 && index < 3 ? "eager" : undefined}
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

      {/* Lightbox Aksesibel (Keyboard ArrowLeft/ArrowRight/Home/End/Escape + Swipe Horizontal + Tombol Tutup) */}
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
          onKeyDown={handleDialogKeyDown}
          className="flex h-[min(calc(100dvh-2rem),48rem)] max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden bg-card p-0 text-foreground sm:max-w-5xl"
        >
          {displayedPhoto ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <DialogTitle className="truncate text-sm font-medium">
                    {getGalleryCategoryLabel(displayedPhoto.category)}
                  </DialogTitle>
                  <DialogDescription className="shrink-0 text-xs tabular-nums">
                    {safeIndex + 1} / {visiblePhotos.length}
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
                data-testid="gallery-lightbox-stage"
                className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-secondary/70 p-3 sm:p-5"
                onTouchStart={(event) => {
                  if (event.touches.length !== 1) {
                    touchStartRef.current = null;
                    return;
                  }
                  const touch = event.changedTouches[0];
                  touchStartRef.current = touch
                    ? { x: touch.clientX, y: touch.clientY }
                    : null;
                }}
                onTouchCancel={() => {
                  touchStartRef.current = null;
                }}
                onTouchEnd={(event) => {
                  const start = touchStartRef.current;
                  const end = event.changedTouches[0];
                  touchStartRef.current = null;
                  if (!start || !end || !canNavigate) {
                    return;
                  }
                  const deltaX = end.clientX - start.x;
                  const deltaY = end.clientY - start.y;
                  if (
                    Math.abs(deltaX) < SWIPE_THRESHOLD_PX ||
                    Math.abs(deltaX) <= Math.abs(deltaY) * HORIZONTAL_DOMINANCE_RATIO
                  ) {
                    return;
                  }
                  if (deltaX > 0) {
                    handlePreviousPhoto();
                  } else {
                    handleNextPhoto();
                  }
                }}
              >
                <div className="relative size-full">
                  <Image
                    key={displayedPhoto.id}
                    src={displayedPhoto.public_url}
                    alt={displayedPhoto.alt_text}
                    fill
                    priority
                    sizes="(min-width: 1024px) 960px, calc(100vw - 48px)"
                    className="object-contain"
                  />
                </div>
              </div>

              <div className="flex shrink-0 flex-col gap-2.5 border-t border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
                <p className="line-clamp-2 text-sm leading-relaxed text-foreground">
                  {displayedPhoto.caption?.trim() || displayedPhoto.alt_text}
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
