"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  ImageIcon,
  PencilIcon,
  StarIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  deleteVillaGalleryPhotoAction,
  reorderVillaGalleryPhotoAction,
  setVillaGalleryCoverAction,
  updateVillaGalleryPhotoAction,
  uploadVillaGalleryPhotoAction,
} from "@/features/villa/admin-actions";
import { MAX_GALLERY_IMAGE_SIZE_BYTES } from "@/features/villa/admin-schemas";
import type {
  AdminVillaGalleryItem,
  AdminVillaRoom,
} from "@/features/villa/admin-types";
import type { GalleryCategory } from "@/features/villa/types";
import {
  GALLERY_CATEGORY_LABELS,
  GALLERY_CATEGORY_ORDER,
  getGalleryCategoryLabel,
} from "@/features/villa/villa-utils";
import { formatNumberId } from "@/lib/format";

const UNASSIGNED_ROOM_VALUE = "__none__";

interface AdminGalleryTabProps {
  gallery: AdminVillaGalleryItem[];
  rooms?: AdminVillaRoom[];
}

export function AdminGalleryTab({ gallery, rooms = [] }: AdminGalleryTabProps) {
  const roomNameById = new Map(rooms.map((room) => [room.id, room.name]));
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [prevServerGallery, setPrevServerGallery] = useState(gallery);
  const [localGallery, setLocalGallery] =
    useState<AdminVillaGalleryItem[]>(gallery);

  if (gallery !== prevServerGallery) {
    setPrevServerGallery(gallery);
    setLocalGallery(gallery);
  }

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [busyPhotoId, setBusyPhotoId] = useState<string | null>(null);

  // State Form Unggah Foto
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadCategory, setUploadCategory] =
    useState<GalleryCategory>("bedroom");
  const [uploadRoomId, setUploadRoomId] = useState<string>(
    rooms[0]?.id ?? UNASSIGNED_ROOM_VALUE
  );
  const [uploadAltText, setUploadAltText] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadIsCover, setUploadIsCover] = useState(localGallery.length === 0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadFieldErrors, setUploadFieldErrors] = useState<
    Record<string, string[]>
  >({});

  // State Dialog Edit Metadata
  const [editingPhoto, setEditingPhoto] =
    useState<AdminVillaGalleryItem | null>(null);
  const [editCategory, setEditCategory] = useState<GalleryCategory>("other");
  const [editRoomId, setEditRoomId] = useState<string>(UNASSIGNED_ROOM_VALUE);
  const [editAltText, setEditAltText] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFieldErrors, setEditFieldErrors] = useState<
    Record<string, string[]>
  >({});

  // State Dialog Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] =
    useState<AdminVillaGalleryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const coverPhoto = localGallery.find((photo) => photo.is_cover) ?? null;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setUploadError(null);
    setUploadFieldErrors({});

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_GALLERY_IMAGE_SIZE_BYTES) {
      setSelectedFile(null);
      setUploadFieldErrors({
        photoFile: ["Ukuran file foto maksimal 5 MB."],
      });
      setUploadError("Ukuran file foto maksimal 5 MB.");
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));

    if (!uploadAltText.trim()) {
      const baseName = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim();
      if (baseName.length >= 2) {
        setUploadAltText(baseName.slice(0, 120));
      }
    }
  }

  function resetUploadForm(nextHasPhotos: boolean) {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setSelectedFile(null);
    setUploadAltText("");
    setUploadCaption("");
    setUploadIsCover(!nextHasPhotos);
    setUploadError(null);
    setUploadFieldErrors({});
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleUploadSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadError(null);
    setUploadFieldErrors({});
    setBannerError(null);
    setBannerSuccess(null);

    if (!selectedFile) {
      setUploadError("Silakan pilih file foto terlebih dahulu.");
      setUploadFieldErrors({
        photoFile: ["Silakan pilih file foto terlebih dahulu."],
      });
      return;
    }

    setIsUploading(true);

    const formData = new FormData();
    formData.set("photoFile", selectedFile);
    formData.set("category", uploadCategory);
    formData.set(
      "roomId",
      uploadRoomId === UNASSIGNED_ROOM_VALUE ? "" : uploadRoomId
    );
    formData.set("altText", uploadAltText);
    formData.set("caption", uploadCaption);
    formData.set("isCover", uploadIsCover ? "true" : "false");

    const result = await uploadVillaGalleryPhotoAction(formData);

    if (!result.ok) {
      setUploadError(result.message);
      setUploadFieldErrors(result.fieldErrors ?? {});
      setIsUploading(false);
      return;
    }

    const uploaded = result.data;
    setLocalGallery((prev) => {
      const normalizedPrev = uploaded.is_cover
        ? prev.map((item) => ({ ...item, is_cover: false }))
        : prev;
      return [...normalizedPrev, uploaded].sort(
        (a, b) =>
          a.sort_order - b.sort_order ||
          a.created_at.localeCompare(b.created_at)
      );
    });
    resetUploadForm(true);
    setIsUploading(false);
    setBannerSuccess(
      uploaded.is_cover
        ? `Foto "${uploaded.alt_text}" berhasil diunggah dan ditetapkan sebagai Foto Sampul Utama.`
        : `Foto "${uploaded.alt_text}" berhasil diunggah ke galeri villa.`
    );
  }

  function openEditDialog(photo: AdminVillaGalleryItem) {
    setEditingPhoto(photo);
    setEditCategory(photo.category);
    setEditRoomId(photo.room_id ?? UNASSIGNED_ROOM_VALUE);
    setEditAltText(photo.alt_text);
    setEditCaption(photo.caption ?? "");
    setEditError(null);
    setEditFieldErrors({});
  }

  async function handleSaveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingPhoto) {
      return;
    }

    setEditError(null);
    setEditFieldErrors({});
    setBannerError(null);
    setBannerSuccess(null);
    setIsSavingEdit(true);

    const result = await updateVillaGalleryPhotoAction({
      photoId: editingPhoto.id,
      category: editCategory,
      roomId: editRoomId === UNASSIGNED_ROOM_VALUE ? "" : editRoomId,
      altText: editAltText,
      caption: editCaption,
    });

    if (!result.ok) {
      setEditError(result.message);
      setEditFieldErrors(result.fieldErrors ?? {});
      setIsSavingEdit(false);
      return;
    }

    const updatedPhoto = result.data;
    setLocalGallery((prev) =>
      prev.map((item) => (item.id === updatedPhoto.id ? updatedPhoto : item))
    );
    setIsSavingEdit(false);
    setEditingPhoto(null);
    setBannerSuccess(`Metadata foto "${updatedPhoto.alt_text}" diperbarui.`);
  }

  async function handleSetCover(photo: AdminVillaGalleryItem) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyPhotoId(photo.id);

    const previousGallery = localGallery;
    // Optimistic cover switch instan
    setLocalGallery((prev) =>
      prev.map((item) => ({
        ...item,
        is_cover: item.id === photo.id,
      }))
    );

    const result = await setVillaGalleryCoverAction({ photoId: photo.id });

    setBusyPhotoId(null);

    if (!result.ok) {
      setLocalGallery(previousGallery);
      setBannerError(result.message);
      return;
    }

    setBannerSuccess(
      `Foto "${photo.alt_text}" ditetapkan sebagai Foto Sampul Utama.`
    );
  }

  async function handleReorder(
    photo: AdminVillaGalleryItem,
    direction: "up" | "down"
  ) {
    const currentIndex = localGallery.findIndex((item) => item.id === photo.id);
    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= localGallery.length
    ) {
      return;
    }

    setBannerError(null);
    setBannerSuccess(null);
    setBusyPhotoId(photo.id);

    const previousGallery = localGallery;
    const optimisticGallery = [...localGallery];
    const [moved] = optimisticGallery.splice(currentIndex, 1);
    optimisticGallery.splice(targetIndex, 0, moved);
    setLocalGallery(
      optimisticGallery.map((item, idx) => ({
        ...item,
        sort_order: idx + 1,
      }))
    );

    const result = await reorderVillaGalleryPhotoAction({
      photoId: photo.id,
      direction,
    });

    setBusyPhotoId(null);

    if (!result.ok) {
      setLocalGallery(previousGallery);
      setBannerError(result.message);
      return;
    }

    if (result.data.changed) {
      setBannerSuccess(`Urutan foto "${photo.alt_text}" diperbarui.`);
    } else {
      setLocalGallery(previousGallery);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }

    setBannerError(null);
    setBannerSuccess(null);
    setIsDeleting(true);

    const targetId = deleteTarget.id;
    const deletedAlt = deleteTarget.alt_text;
    const result = await deleteVillaGalleryPhotoAction({
      photoId: targetId,
    });

    setIsDeleting(false);

    if (!result.ok) {
      setBannerError(result.message);
      setDeleteTarget(null);
      return;
    }

    setLocalGallery((prev) => prev.filter((item) => item.id !== targetId));
    setDeleteTarget(null);
    setBannerSuccess(
      `Foto "${deletedAlt}" berhasil dihapus dari galeri dan penyimpanan.`
    );
  }

  return (
    <div className="flex flex-col gap-5" data-testid="settings-gallery-panel">
      {bannerError ? (
        <Alert variant="destructive" data-testid="settings-gallery-error">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Gagal Memproses Galeri</AlertTitle>
          <AlertDescription>{bannerError}</AlertDescription>
        </Alert>
      ) : null}

      {bannerSuccess ? (
        <Alert
          data-testid="settings-gallery-success"
          className="border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground *:data-[slot=alert-description]:text-status-confirmed-foreground/90"
        >
          <CheckCircle2Icon strokeWidth={1.5} />
          <AlertTitle>Galeri Diperbarui</AlertTitle>
          <AlertDescription>{bannerSuccess}</AlertDescription>
        </Alert>
      ) : null}

      {/* Form Unggah Foto Baru */}
      <form
        onSubmit={handleUploadSubmit}
        noValidate
        data-testid="gallery-upload-form"
      >
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle>Unggah Foto Baru</CardTitle>
            <CardDescription>
              Foto diunggah ke penyimpanan publik galeri villa (JPG, PNG, atau
              WEBP, maksimal 5 MB) dan langsung tayang di halaman Beranda serta
              Galeri.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="flex flex-col gap-5">
              {uploadError ? (
                <Alert variant="destructive" data-testid="gallery-upload-error">
                  <AlertCircleIcon strokeWidth={1.5} />
                  <AlertTitle>Unggahan Tidak Dapat Diproses</AlertTitle>
                  <AlertDescription>{uploadError}</AlertDescription>
                </Alert>
              ) : null}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Pratinjau & Pemilih File */}
                <div className="flex flex-col gap-3 lg:col-span-5">
                  <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg border border-border bg-secondary">
                    {previewUrl ? (
                      <Image
                        src={previewUrl}
                        alt="Pratinjau foto sebelum diunggah"
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground">
                        <ImageIcon
                          strokeWidth={1.5}
                          className="size-7 text-primary"
                        />
                        <p className="text-xs leading-relaxed">
                          Pilih foto berasio lanskap (4:3 atau 16:9) untuk hasil
                          terbaik di hero dan galeri.
                        </p>
                      </div>
                    )}
                  </div>

                  <Field
                    data-invalid={
                      Boolean(uploadFieldErrors.photoFile) || undefined
                    }
                  >
                    <FieldLabel htmlFor="gallery-photo-file">
                      Pilih File Foto
                    </FieldLabel>
                    <Input
                      ref={fileInputRef}
                      id="gallery-photo-file"
                      name="photoFile"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                      onChange={handleFileChange}
                      disabled={isUploading}
                      aria-invalid={
                        Boolean(uploadFieldErrors.photoFile) || undefined
                      }
                    />
                    <FieldDescription>
                      Format JPG, PNG, atau WEBP &bull; Maksimal 5 MB.
                    </FieldDescription>
                    {uploadFieldErrors.photoFile?.[0] ? (
                      <FieldError>{uploadFieldErrors.photoFile[0]}</FieldError>
                    ) : null}
                  </Field>
                </div>

                {/* Metadata Foto */}
                <div className="lg:col-span-7">
                  <FieldGroup>
                    <Field
                      data-invalid={
                        Boolean(uploadFieldErrors.category) || undefined
                      }
                    >
                      <FieldLabel htmlFor="gallery-upload-category">
                        Kategori Ruangan
                      </FieldLabel>
                      <Select
                        value={uploadCategory}
                        onValueChange={(value) => {
                          if (
                            value &&
                            value in GALLERY_CATEGORY_LABELS
                          ) {
                            setUploadCategory(value as GalleryCategory);
                          }
                        }}
                        disabled={isUploading}
                      >
                        <SelectTrigger
                          id="gallery-upload-category"
                          className="w-full"
                        >
                          <SelectValue>
                            {getGalleryCategoryLabel(uploadCategory)}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {GALLERY_CATEGORY_ORDER.map((categoryKey) => (
                              <SelectItem key={categoryKey} value={categoryKey}>
                                {GALLERY_CATEGORY_LABELS[categoryKey]}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      {uploadFieldErrors.category?.[0] ? (
                        <FieldError>{uploadFieldErrors.category[0]}</FieldError>
                      ) : null}
                    </Field>

                    {rooms.length > 0 ? (
                      <Field>
                        <FieldLabel htmlFor="gallery-upload-room">
                          Tipe Kamar Terkait
                        </FieldLabel>
                        <Select
                          value={uploadRoomId}
                          onValueChange={(value) => {
                            if (value) setUploadRoomId(value);
                          }}
                          disabled={isUploading}
                        >
                          <SelectTrigger
                            id="gallery-upload-room"
                            className="w-full"
                          >
                            <SelectValue>
                              {uploadRoomId === UNASSIGNED_ROOM_VALUE
                                ? "Area Umum / Semua Kamar"
                                : (roomNameById.get(uploadRoomId) ??
                                  "Pilih tipe kamar")}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value={UNASSIGNED_ROOM_VALUE}>
                                Area Umum / Semua Kamar
                              </SelectItem>
                              {rooms.map((room) => (
                                <SelectItem key={room.id} value={room.id}>
                                  {room.name}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>
                    ) : null}

                    <Field
                      data-invalid={
                        Boolean(uploadFieldErrors.altText) || undefined
                      }
                    >
                      <FieldLabel htmlFor="gallery-upload-alt">
                        Teks Alternatif Foto (Wajib)
                      </FieldLabel>
                      <Input
                        id="gallery-upload-alt"
                        name="altText"
                        value={uploadAltText}
                        onChange={(e) => setUploadAltText(e.target.value)}
                        placeholder="Contoh: Kamar Premier View dengan privat balkon menghadap Telaga Sarangan"
                        disabled={isUploading}
                        aria-invalid={
                          Boolean(uploadFieldErrors.altText) || undefined
                        }
                      />
                      <FieldDescription>
                        Digunakan untuk aksesibilitas pembaca layar dan SEO.
                      </FieldDescription>
                      {uploadFieldErrors.altText?.[0] ? (
                        <FieldError>{uploadFieldErrors.altText[0]}</FieldError>
                      ) : null}
                    </Field>

                    <Field
                      data-invalid={
                        Boolean(uploadFieldErrors.caption) || undefined
                      }
                    >
                      <FieldLabel htmlFor="gallery-upload-caption">
                        Keterangan / Caption (Opsional)
                      </FieldLabel>
                      <Input
                        id="gallery-upload-caption"
                        name="caption"
                        value={uploadCaption}
                        onChange={(e) => setUploadCaption(e.target.value)}
                        placeholder="Teks singkat yang tampil di tampilan perbesar galeri"
                        disabled={isUploading}
                        aria-invalid={
                          Boolean(uploadFieldErrors.caption) || undefined
                        }
                      />
                      {uploadFieldErrors.caption?.[0] ? (
                        <FieldError>{uploadFieldErrors.caption[0]}</FieldError>
                      ) : null}
                    </Field>

                    <Field orientation="horizontal">
                      <Checkbox
                        id="gallery-upload-is-cover"
                        checked={uploadIsCover}
                        onCheckedChange={(checked) =>
                          setUploadIsCover(checked === true)
                        }
                        disabled={isUploading}
                      />
                      <FieldContent>
                        <FieldLabel
                          htmlFor="gallery-upload-is-cover"
                          className="cursor-pointer font-medium"
                        >
                          Jadikan Foto Sampul Utama (Hero Beranda)
                        </FieldLabel>
                        <FieldDescription>
                          Jika dicentang, foto sampul sebelumnya otomatis
                          diganti dengan foto ini.
                        </FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldGroup>
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <p className="text-xs text-muted-foreground">
              {selectedFile
                ? `Siap diunggah: ${selectedFile.name}`
                : "Belum ada file dipilih."}
            </p>
            <Button
              type="submit"
              disabled={isUploading || !selectedFile}
              data-testid="upload-gallery-button"
            >
              {isUploading ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" strokeWidth={1.5} />
              )}
              {isUploading ? "Mengunggah..." : "Unggah Foto"}
            </Button>
          </CardFooter>
        </Card>
      </form>

      {/* Daftar Foto Galeri */}
      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Foto Galeri Terpublikasi</CardTitle>
          <CardDescription className="tabular-nums">
            Total {formatNumberId(localGallery.length)} foto tersimpan.{" "}
            {coverPhoto
              ? `Sampul utama aktif: "${coverPhoto.alt_text}".`
              : "Belum ada foto sampul utama yang ditandai — foto pertama akan dipakai otomatis."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {localGallery.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-secondary/40 px-6 py-12 text-center">
              <ImageIcon strokeWidth={1.5} className="size-7 text-primary" />
              <p className="text-sm font-semibold text-foreground">
                Galeri foto masih kosong
              </p>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                Unggah foto pertama melalui formulir di atas. Tab kategori di
                halaman Galeri publik akan muncul otomatis mengikuti foto yang
                tersedia.
              </p>
            </div>
          ) : (
            <div
              data-testid="admin-gallery-grid"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {localGallery.map((photo, index) => {
                const isCardBusy = busyPhotoId === photo.id;
                return (
                  <article
                    key={photo.id}
                    data-testid="admin-gallery-card"
                    className="flex flex-col overflow-hidden rounded-lg border border-border bg-card"
                  >
                    <div className="relative aspect-4/3 w-full bg-secondary">
                      <Image
                        src={photo.public_url}
                        alt={photo.alt_text}
                        fill
                        sizes="(min-width: 1024px) 340px, (min-width: 640px) 48vw, 100vw"
                        className="object-cover"
                      />
                    </div>

                    <div className="flex flex-1 flex-col gap-2.5 p-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="tabular-nums">
                          #{photo.sort_order}
                        </Badge>
                        {photo.room_id && roomNameById.has(photo.room_id) ? (
                          <Badge variant="info">
                            {roomNameById.get(photo.room_id)}
                          </Badge>
                        ) : null}
                        <Badge variant="secondary">
                          {getGalleryCategoryLabel(photo.category)}
                        </Badge>
                        {photo.is_cover ? (
                          <Badge
                            variant="confirmed"
                            data-testid="gallery-cover-badge"
                          >
                            Sampul Utama
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <p className="line-clamp-1 text-sm font-medium text-foreground">
                          {photo.alt_text}
                        </p>
                        {photo.caption ? (
                          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {photo.caption}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground/75">
                            Tanpa keterangan tambahan
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/45 px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          aria-label={`Naikkan urutan ${photo.alt_text}`}
                          disabled={index === 0 || isCardBusy}
                          onClick={() => handleReorder(photo, "up")}
                        >
                          <ChevronUpIcon strokeWidth={1.5} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          aria-label={`Turunkan urutan ${photo.alt_text}`}
                          disabled={
                            index === localGallery.length - 1 || isCardBusy
                          }
                          onClick={() => handleReorder(photo, "down")}
                        >
                          <ChevronDownIcon strokeWidth={1.5} />
                        </Button>

                        {!photo.is_cover ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={isCardBusy}
                            onClick={() => handleSetCover(photo)}
                            data-testid={`set-cover-${photo.id}`}
                          >
                            <StarIcon
                              data-icon="inline-start"
                              strokeWidth={1.5}
                            />
                            Jadikan Sampul
                          </Button>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          aria-label={`Ubah informasi ${photo.alt_text}`}
                          disabled={isCardBusy}
                          onClick={() => openEditDialog(photo)}
                        >
                          <PencilIcon strokeWidth={1.5} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Hapus ${photo.alt_text}`}
                          disabled={isCardBusy}
                          onClick={() => setDeleteTarget(photo)}
                          className="text-status-danger-foreground hover:bg-status-danger"
                        >
                          <Trash2Icon strokeWidth={1.5} />
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Edit Metadata Foto */}
      <Dialog
        open={editingPhoto !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isSavingEdit) {
            setEditingPhoto(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ubah Metadata Foto</DialogTitle>
            <DialogDescription>
              Perbarui kategori ruangan, teks alternatif, dan keterangan foto.
            </DialogDescription>
          </DialogHeader>

          <form
            id="gallery-edit-form"
            onSubmit={handleSaveEdit}
            noValidate
            className="flex flex-col gap-4"
          >
            {editError ? (
              <Alert variant="destructive">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Gagal Menyimpan Perubahan</AlertTitle>
                <AlertDescription>{editError}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup className="gap-4">
              <Field
                data-invalid={Boolean(editFieldErrors.category) || undefined}
              >
                <FieldLabel htmlFor="gallery-edit-category">
                  Kategori Ruangan
                </FieldLabel>
                <Select
                  value={editCategory}
                  onValueChange={(value) => {
                    if (value && value in GALLERY_CATEGORY_LABELS) {
                      setEditCategory(value as GalleryCategory);
                    }
                  }}
                  disabled={isSavingEdit}
                >
                  <SelectTrigger id="gallery-edit-category" className="w-full">
                    <SelectValue>
                      {getGalleryCategoryLabel(editCategory)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {GALLERY_CATEGORY_ORDER.map((categoryKey) => (
                        <SelectItem key={categoryKey} value={categoryKey}>
                          {GALLERY_CATEGORY_LABELS[categoryKey]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {editFieldErrors.category?.[0] ? (
                  <FieldError>{editFieldErrors.category[0]}</FieldError>
                ) : null}
              </Field>

              {rooms.length > 0 ? (
                <Field>
                  <FieldLabel htmlFor="gallery-edit-room">
                    Tipe Kamar Terkait
                  </FieldLabel>
                  <Select
                    value={editRoomId}
                    onValueChange={(value) => {
                      if (value) setEditRoomId(value);
                    }}
                    disabled={isSavingEdit}
                  >
                    <SelectTrigger id="gallery-edit-room" className="w-full">
                      <SelectValue>
                        {editRoomId === UNASSIGNED_ROOM_VALUE
                          ? "Area Umum / Semua Kamar"
                          : (roomNameById.get(editRoomId) ?? "Pilih tipe kamar")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={UNASSIGNED_ROOM_VALUE}>
                          Area Umum / Semua Kamar
                        </SelectItem>
                        {rooms.map((room) => (
                          <SelectItem key={room.id} value={room.id}>
                            {room.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              ) : null}

              <Field
                data-invalid={Boolean(editFieldErrors.altText) || undefined}
              >
                <FieldLabel htmlFor="gallery-edit-alt">
                  Teks Alternatif Foto
                </FieldLabel>
                <Input
                  id="gallery-edit-alt"
                  value={editAltText}
                  onChange={(e) => setEditAltText(e.target.value)}
                  disabled={isSavingEdit}
                  aria-invalid={Boolean(editFieldErrors.altText) || undefined}
                />
                {editFieldErrors.altText?.[0] ? (
                  <FieldError>{editFieldErrors.altText[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(editFieldErrors.caption) || undefined}
              >
                <FieldLabel htmlFor="gallery-edit-caption">
                  Keterangan / Caption (Opsional)
                </FieldLabel>
                <Input
                  id="gallery-edit-caption"
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  disabled={isSavingEdit}
                  aria-invalid={Boolean(editFieldErrors.caption) || undefined}
                />
                {editFieldErrors.caption?.[0] ? (
                  <FieldError>{editFieldErrors.caption[0]}</FieldError>
                ) : null}
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingEdit}
                />
              }
            >
              Batal
            </DialogClose>
            <Button
              type="submit"
              form="gallery-edit-form"
              disabled={isSavingEdit}
              data-testid="save-gallery-edit-button"
            >
              {isSavingEdit ? <Spinner data-icon="inline-start" /> : null}
              {isSavingEdit ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Foto */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus Foto dari Galeri?</DialogTitle>
            <DialogDescription>
              Foto{" "}
              <span className="font-medium text-foreground">
                {deleteTarget?.alt_text}
              </span>{" "}
              beserta berkas gambarnya di penyimpanan akan dihapus secara
              permanen.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <DialogClose
              render={
                <Button type="button" variant="outline" disabled={isDeleting} />
              }
            >
              Batal
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              data-testid="confirm-delete-gallery-button"
            >
              {isDeleting ? <Spinner data-icon="inline-start" /> : null}
              {isDeleting ? "Menghapus..." : "Hapus Foto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
