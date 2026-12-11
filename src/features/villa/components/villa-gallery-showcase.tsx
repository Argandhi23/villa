"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "cn";
import {
  ArrowRightIcon,
  BedDoubleIcon,
  CameraIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExpandIcon,
  MessageCircleIcon,
  UsersIcon,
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
import type {
  GalleryFilterValue,
  PublicVillaGalleryItem,
  PublicVillaRoom,
} from "@/features/villa/types";
import {
  buildActiveGalleryCategories,
  filterGalleryPhotos,
  getGalleryCategoryLabel,
  parseGalleryCategoryParam,
} from "@/features/villa/villa-utils";
import { formatRupiah } from "@/lib/format";

interface VillaGalleryShowcaseProps {
  photos: PublicVillaGalleryItem[];
  rooms?: PublicVillaRoom[];
  villaName: string;
  galleryWhatsAppUrl: string | null;
  columns?: 3 | 4;
  initialCategory?: GalleryFilterValue;
  initialRoomSlug?: string | null;
}

const SWIPE_THRESHOLD_PX = 48;
const HORIZONTAL_DOMINANCE_RATIO = 1.25;

export function VillaGalleryShowcaseWithQuery(
  props: Omit<VillaGalleryShowcaseProps, "initialCategory" | "initialRoomSlug">
) {
  const searchParams = useSearchParams();
  const queryCategory = parseGalleryCategoryParam(searchParams.get("kategori"));
  const queryRoomSlug = searchParams.get("kamar")?.trim().toLowerCase() || null;

  return (
    <VillaGalleryShowcase
      key={`${queryRoomSlug ?? "all"}:${queryCategory}`}
      {...props}
      initialCategory={queryCategory}
      initialRoomSlug={queryRoomSlug}
    />
  );
}

export function VillaGalleryShowcase({
  photos,
  rooms = [],
  villaName,
  galleryWhatsAppUrl,
  columns = 4,
  initialCategory = "all",
  initialRoomSlug = null,
}: VillaGalleryShowcaseProps) {
  const roomById = useMemo(
    () => new Map(rooms.map((room) => [room.id, room])),
    [rooms]
  );

  // Gunakan mode filter per Tipe Kamar bila tersedia rooms & foto yang tertaut ke room_id
  const roomTabs = useMemo(() => {
    if (rooms.length === 0) {
      return [];
    }
    const countsByRoomId = new Map<string, number>();
    let linkedCount = 0;
    for (const photo of photos) {
      if (photo.room_id && roomById.has(photo.room_id)) {
        countsByRoomId.set(
          photo.room_id,
          (countsByRoomId.get(photo.room_id) ?? 0) + 1
        );
        linkedCount += 1;
      }
    }
    if (linkedCount === 0) {
      return [];
    }

    return rooms
      .map((room) => ({
        room,
        count: countsByRoomId.get(room.id) ?? 0,
      }))
      .filter((entry) => entry.count > 0);
  }, [photos, roomById, rooms]);

  const useRoomFilter = roomTabs.length > 0;

  const resolvedInitialRoomFilter = useMemo(() => {
    if (!useRoomFilter || !initialRoomSlug) {
      return "all";
    }
    const matched = roomTabs.find(
      (entry) => entry.room.slug === initialRoomSlug
    );
    return matched ? matched.room.slug : "all";
  }, [initialRoomSlug, roomTabs, useRoomFilter]);

  const categoryTabs = useMemo(
    () => buildActiveGalleryCategories(photos),
    [photos]
  );

  const [selectedRoomSlug, setSelectedRoomSlug] = useState<string>(
    resolvedInitialRoomFilter
  );
  const [selectedCategory, setSelectedCategory] =
    useState<GalleryFilterValue>(initialCategory);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const activeRoomTab = useMemo(() => {
    if (!useRoomFilter || selectedRoomSlug === "all") {
      return null;
    }
    return roomTabs.find((entry) => entry.room.slug === selectedRoomSlug) ?? null;
  }, [roomTabs, selectedRoomSlug, useRoomFilter]);

  const activeCategory: GalleryFilterValue = categoryTabs.some(
    (tab) => tab.value === selectedCategory
  )
    ? selectedCategory
    : "all";

  const activeCategoryTab =
    categoryTabs.find((tab) => tab.value === activeCategory) ?? null;

  const visiblePhotos = useMemo(() => {
    if (useRoomFilter) {
      if (!activeRoomTab) {
        return photos;
      }
      return photos.filter((photo) => photo.room_id === activeRoomTab.room.id);
    }
    return filterGalleryPhotos(photos, activeCategory);
  }, [activeCategory, activeRoomTab, photos, useRoomFilter]);

  const safeIndex =
    visiblePhotos.length > 0
      ? Math.min(Math.max(0, lightboxIndex), visiblePhotos.length - 1)
      : 0;
  const isLightboxOpen = lightboxOpen && visiblePhotos.length > 0;
  const displayedPhoto =
    visiblePhotos.length > 0 ? visiblePhotos[safeIndex] : null;
  const displayedPhotoRoom =
    displayedPhoto?.room_id ? (roomById.get(displayedPhoto.room_id) ?? null) : null;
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
        className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-7 sm:p-10"
      >
        <CameraIcon
          aria-hidden={true}
          strokeWidth={1.5}
          className="size-7 text-primary"
        />
        <div className="flex max-w-xl flex-col gap-1.5">
          <h3 className="text-xl font-semibold tracking-tight text-foreground">
            Galeri foto sedang dipersiapkan
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Belum ada foto ruangan yang diunggah untuk {villaName} saat ini.
            Anda tetap dapat melihat daftar lengkap fasilitas, jam menginap, dan
            ketentuan, atau meminta dokumentasi terbaru langsung kepada
            pengelola.
          </p>
        </div>

        {galleryWhatsAppUrl ? (
          <Button
            variant="outline"
            size="default"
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
            <MessageCircleIcon data-icon="inline-start" strokeWidth={1.5} />
            Minta Foto via WhatsApp
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Pill Tabs Filter: Per Tipe Kamar (default bila ada rooms) atau Per Kategori */}
      <div className="flex flex-col gap-4">
        {useRoomFilter ? (
          <div
            role="tablist"
            aria-label="Filter foto berdasarkan tipe kamar"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!activeRoomTab}
              onClick={() => {
                setSelectedRoomSlug("all");
                setLightboxOpen(false);
                setLightboxIndex(0);
              }}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                !activeRoomTab
                  ? "border-primary bg-primary font-semibold text-primary-foreground"
                  : "border-border bg-card font-medium text-foreground hover:bg-secondary"
              )}
            >
              <span>Semua Kamar</span>
              <span
                className={cn(
                  "text-xs tabular-nums",
                  !activeRoomTab
                    ? "text-primary-foreground/80"
                    : "text-muted-foreground"
                )}
              >
                ({photos.length})
              </span>
            </button>

            {roomTabs.map(({ room, count }) => {
              const isActive = activeRoomTab?.room.id === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setSelectedRoomSlug(room.slug);
                    setLightboxOpen(false);
                    setLightboxIndex(0);
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "border-primary bg-primary font-semibold text-primary-foreground"
                      : "border-border bg-card font-medium text-foreground hover:bg-secondary"
                  )}
                >
                  <span>{room.name}</span>
                  <span
                    className={cn(
                      "text-xs tabular-nums",
                      isActive
                        ? "text-primary-foreground/80"
                        : "text-muted-foreground"
                    )}
                  >
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div
            role="tablist"
            aria-label="Filter kategori foto ruangan"
            className="flex flex-wrap items-center gap-2"
          >
            {categoryTabs.map((tab) => {
              const isActive = tab.value === activeCategory;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setSelectedCategory(tab.value);
                    setLightboxOpen(false);
                    setLightboxIndex(0);
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "border-primary bg-primary font-semibold text-primary-foreground"
                      : "border-border bg-card font-medium text-foreground hover:bg-secondary"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "text-xs tabular-nums",
                      isActive
                        ? "text-primary-foreground/80"
                        : "text-muted-foreground"
                    )}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Header ringkas untuk tab aktif */}
        {useRoomFilter && activeRoomTab ? (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:px-5">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="font-serif text-xl font-semibold text-foreground">
                  {activeRoomTab.room.name}
                </h3>
                <span className="text-sm font-bold text-primary tabular-nums">
                  {formatRupiah(activeRoomTab.room.weekday_price)}/malam
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {activeRoomTab.room.short_description}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <BedDoubleIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-3.5 text-primary"
                  />
                  {activeRoomTab.room.bed_type}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <UsersIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-3.5 text-primary"
                  />
                  Maks. {activeRoomTab.room.max_guests} tamu
                </span>
                <span className="tabular-nums">{visiblePhotos.length} foto</span>
              </div>
            </div>

            <Button
              size="sm"
              className="w-fit shrink-0 rounded-full px-4"
              render={
                <Link href={`/booking?kamar=${activeRoomTab.room.slug}`} />
              }
              nativeButton={false}
            >
              Booking {activeRoomTab.room.name}
              <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              {useRoomFilter
                ? `Semua Tipe Kamar (${roomTabs.length})`
                : activeCategoryTab?.value === "all"
                  ? "Semua Ruangan & Area"
                  : activeCategoryTab?.label}
            </h3>
            <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground tabular-nums">
              {visiblePhotos.length} foto
            </span>
          </div>
        )}
      </div>

      {/* Grid Kartu Foto rounded-2xl */}
      <div
        data-testid="gallery-photo-grid"
        className={cn(
          "grid grid-cols-1 gap-4 sm:grid-cols-2",
          columns === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
        )}
      >
        {visiblePhotos.map((photo, index) => {
          const room = photo.room_id ? roomById.get(photo.room_id) : null;
          const badgeLabel = room
            ? `${room.name} · ${formatRupiah(room.weekday_price)}`
            : getGalleryCategoryLabel(photo.category);
          const captionText = photo.caption?.trim() || photo.alt_text;

          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => handleOpenLightbox(index)}
              aria-label={`Buka foto ${captionText} (${badgeLabel})`}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors duration-150 hover:border-primary/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
            >
              <div className="relative aspect-4/3 w-full overflow-hidden bg-secondary">
                <Image
                  src={photo.public_url}
                  alt={photo.alt_text}
                  fill
                  priority={index === 0}
                  loading={index > 0 && index < 4 ? "eager" : undefined}
                  sizes={
                    columns === 4
                      ? "(min-width: 1024px) 285px, (min-width: 640px) calc(50vw - 44px), calc(100vw - 40px)"
                      : "(min-width: 1024px) 380px, (min-width: 640px) calc(50vw - 44px), calc(100vw - 40px)"
                  }
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                {photo.is_cover ? (
                  <span className="absolute top-3 left-3 rounded-full bg-primary/90 px-2.5 py-0.5 text-[0.6875rem] font-medium text-primary-foreground">
                    Foto Utama
                  </span>
                ) : null}
              </div>

              <div className="flex flex-1 items-start justify-between gap-3 border-t border-border px-4 py-3.5">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-[0.6875rem] font-semibold tracking-[0.04em] text-primary uppercase tabular-nums">
                    {badgeLabel}
                  </span>
                  <span className="line-clamp-2 text-sm leading-snug text-foreground">
                    {captionText}
                  </span>
                </div>
                <ExpandIcon
                  aria-hidden={true}
                  strokeWidth={1.5}
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Lightbox Aksesibel */}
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
          className="flex h-[min(calc(100dvh-2rem),48rem)] max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-2xl bg-card p-0 text-foreground sm:max-w-5xl"
        >
          {displayedPhoto ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <DialogTitle className="truncate text-sm font-semibold tabular-nums">
                    {displayedPhotoRoom
                      ? `${displayedPhotoRoom.name} — ${formatRupiah(displayedPhotoRoom.weekday_price)}/malam`
                      : getGalleryCategoryLabel(displayedPhoto.category)}
                  </DialogTitle>
                  <DialogDescription className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs tabular-nums">
                    {safeIndex + 1} / {visiblePhotos.length}
                  </DialogDescription>
                </div>

                <DialogClose
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full"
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
                    Math.abs(deltaX) <=
                      Math.abs(deltaY) * HORIZONTAL_DOMINANCE_RATIO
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

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {displayedPhotoRoom ? (
                    <Button
                      size="sm"
                      className="rounded-full"
                      render={
                        <Link
                          href={`/booking?kamar=${displayedPhotoRoom.slug}`}
                        />
                      }
                      nativeButton={false}
                    >
                      Booking Kamar Ini
                      <ArrowRightIcon
                        data-icon="inline-end"
                        strokeWidth={1.5}
                      />
                    </Button>
                  ) : null}

                  {canNavigate ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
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
                        className="rounded-full"
                        onClick={handleNextPhoto}
                        aria-label="Foto berikutnya"
                      >
                        Berikutnya
                        <ChevronRightIcon
                          data-icon="inline-end"
                          strokeWidth={1.5}
                        />
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
