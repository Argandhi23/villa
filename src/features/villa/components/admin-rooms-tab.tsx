"use client";

import { useState } from "react";
import {
  AlertCircleIcon,
  BedDoubleIcon,
  CheckCircle2Icon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  createVillaRoomAction,
  deleteVillaRoomAction,
  toggleVillaRoomActiveAction,
  updateVillaRoomAction,
} from "@/features/villa/admin-actions";
import { slugifyRoomName } from "@/features/villa/admin-schemas";
import type { AdminVillaRoom } from "@/features/villa/admin-types";
import { formatNumberId, formatRupiah } from "@/lib/format";

interface AdminRoomsTabProps {
  rooms: AdminVillaRoom[];
}

interface RoomFormState {
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  weekdayPrice: string;
  weekendPrice: string;
  maxGuests: string;
  bedType: string;
  highlightsText: string;
  facilitiesText: string;
  unitNumbersText: string;
  sortOrder: string;
  isActive: boolean;
}

function emptyRoomForm(nextSortOrder: number): RoomFormState {
  return {
    name: "",
    slug: "",
    shortDescription: "",
    description: "",
    weekdayPrice: "200000",
    weekendPrice: "200000",
    maxGuests: "2",
    bedType: "Double Bed",
    highlightsText: "",
    facilitiesText: "",
    unitNumbersText: "",
    sortOrder: String(nextSortOrder),
    isActive: true,
  };
}

function roomToForm(room: AdminVillaRoom): RoomFormState {
  return {
    name: room.name,
    slug: room.slug,
    shortDescription: room.short_description,
    description: room.description,
    weekdayPrice: String(room.weekday_price),
    weekendPrice: String(room.weekend_price),
    maxGuests: String(room.max_guests),
    bedType: room.bed_type,
    highlightsText: room.highlights.join(", "),
    facilitiesText: room.facilities.join("\n"),
    unitNumbersText: room.units.map((u) => u.unit_number).join(", "),
    sortOrder: String(room.sort_order),
    isActive: room.is_active,
  };
}

function parseHighlights(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function parseFacilities(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((item) => item.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 25);
}

function parseUnitNumbers(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 50);
}

export function AdminRoomsTab({ rooms }: AdminRoomsTabProps) {
  const [prevServerRooms, setPrevServerRooms] = useState(rooms);
  const [localRooms, setLocalRooms] = useState<AdminVillaRoom[]>(rooms);
  if (rooms !== prevServerRooms) {
    setPrevServerRooms(rooms);
    setLocalRooms(rooms);
  }

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [busyRoomId, setBusyRoomId] = useState<string | null>(null);

  // Dialog Tambah / Edit Tipe Kamar
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<AdminVillaRoom | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [formState, setFormState] = useState<RoomFormState>(() =>
    emptyRoomForm(rooms.length + 1)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Dialog Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState<AdminVillaRoom | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  function openCreateDialog() {
    const nextOrder =
      localRooms.reduce((max, r) => Math.max(max, r.sort_order), 0) + 1;
    setEditingRoom(null);
    setSlugTouched(false);
    setFormState(emptyRoomForm(nextOrder));
    setFormError(null);
    setFieldErrors({});
    setDialogOpen(true);
  }

  function openEditDialog(room: AdminVillaRoom) {
    setEditingRoom(room);
    setSlugTouched(true);
    setFormState(roomToForm(room));
    setFormError(null);
    setFieldErrors({});
    setDialogOpen(true);
  }

  async function handleSaveRoom(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setBannerError(null);
    setBannerSuccess(null);
    setIsSaving(true);

    const payload = {
      name: formState.name,
      slug: formState.slug,
      shortDescription: formState.shortDescription,
      description: formState.description,
      weekdayPrice: Number(formState.weekdayPrice),
      weekendPrice: Number(formState.weekendPrice),
      maxGuests: Number(formState.maxGuests),
      bedType: formState.bedType,
      highlights: parseHighlights(formState.highlightsText),
      facilities: parseFacilities(formState.facilitiesText),
      ...(editingRoom
        ? {}
        : { unitNumbers: parseUnitNumbers(formState.unitNumbersText) }),
      sortOrder: Number(formState.sortOrder),
      isActive: formState.isActive,
    };

    const result = editingRoom
      ? await updateVillaRoomAction({ id: editingRoom.id, ...payload })
      : await createVillaRoomAction(payload);

    if (!result.ok) {
      setFormError(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSaving(false);
      return;
    }

    const saved = result.data;
    setLocalRooms((prev) => {
      const next = editingRoom
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [...prev, saved];
      return next.sort(
        (a, b) =>
          a.sort_order - b.sort_order ||
          a.created_at.localeCompare(b.created_at)
      );
    });

    setIsSaving(false);
    setDialogOpen(false);
    setBannerSuccess(
      editingRoom
        ? `Tipe kamar "${saved.name}" berhasil diperbarui.`
        : `Tipe kamar "${saved.name}" berhasil ditambahkan.`
    );
  }

  async function handleToggleActive(room: AdminVillaRoom) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyRoomId(room.id);

    const previous = localRooms;
    const nextValue = !room.is_active;
    setLocalRooms((prev) =>
      prev.map((item) =>
        item.id === room.id ? { ...item, is_active: nextValue } : item
      )
    );

    const result = await toggleVillaRoomActiveAction({
      roomId: room.id,
      isActive: nextValue,
    });

    setBusyRoomId(null);

    if (!result.ok) {
      setLocalRooms(previous);
      setBannerError(result.message);
      return;
    }

    setLocalRooms((prev) =>
      prev.map((item) => (item.id === result.data.id ? result.data : item))
    );
    setBannerSuccess(
      nextValue
        ? `Tipe kamar "${room.name}" diaktifkan kembali.`
        : `Tipe kamar "${room.name}" dinonaktifkan dari halaman pemesanan.`
    );
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBannerError(null);
    setBannerSuccess(null);
    setIsDeleting(true);

    const targetId = deleteTarget.id;
    const targetName = deleteTarget.name;
    const result = await deleteVillaRoomAction({ roomId: targetId });

    setIsDeleting(false);

    if (!result.ok) {
      setBannerError(result.message);
      setDeleteTarget(null);
      return;
    }

    setLocalRooms((prev) => prev.filter((item) => item.id !== targetId));
    setDeleteTarget(null);
    setBannerSuccess(`Tipe kamar "${targetName}" berhasil dihapus.`);
  }

  const activeCount = localRooms.filter((r) => r.is_active).length;

  return (
    <div className="flex flex-col gap-5" data-testid="settings-rooms-panel">
      {bannerError ? (
        <Alert variant="destructive">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Gagal Memperbarui Tipe Kamar</AlertTitle>
          <AlertDescription>{bannerError}</AlertDescription>
        </Alert>
      ) : null}

      {bannerSuccess ? (
        <Alert className="border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground *:data-[slot=alert-description]:text-status-confirmed-foreground/90">
          <CheckCircle2Icon strokeWidth={1.5} />
          <AlertTitle>Tipe Kamar Diperbarui</AlertTitle>
          <AlertDescription>{bannerSuccess}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <BedDoubleIcon
              strokeWidth={1.5}
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>Daftar Tipe Kamar &amp; Tarif</span>
          </CardTitle>
          <CardDescription className="tabular-nums">
            {formatNumberId(activeCount)} dari{" "}
            {formatNumberId(localRooms.length)} tipe kamar aktif tampil di
            Beranda dan halaman Booking. Perubahan tarif otomatis berlaku untuk
            pemesanan baru.
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              size="sm"
              onClick={openCreateDialog}
              data-testid="add-room-button"
            >
              <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
              Tambah Tipe Kamar
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="p-0">
          {localRooms.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              Belum ada tipe kamar terdaftar. Tambahkan tipe kamar pertama di
              atas.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {localRooms.map((room) => {
                const isBusy = busyRoomId === room.id;
                const isFlatRate = room.weekday_price === room.weekend_price;
                return (
                  <li
                    key={room.id}
                    data-testid={`admin-room-row-${room.slug}`}
                    className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="tabular-nums">
                          #{room.sort_order}
                        </Badge>
                        <span className="text-base font-semibold text-foreground">
                          {room.name}
                        </span>
                        <Badge
                          variant={room.is_active ? "confirmed" : "neutral"}
                        >
                          {room.is_active ? "Aktif" : "Nonaktif"}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          /{room.slug}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {room.short_description}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                        <span className="font-semibold text-primary">
                          {isFlatRate
                            ? `${formatRupiah(room.weekday_price)}/malam (flat)`
                            : `Weekday ${formatRupiah(room.weekday_price)} • Weekend ${formatRupiah(room.weekend_price)}`}
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <BedDoubleIcon strokeWidth={1.5} className="size-3.5" />
                          {room.bed_type}
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <UsersIcon strokeWidth={1.5} className="size-3.5" />
                          Maks. {room.max_guests} tamu
                        </span>
                        {room.units.length > 0 ? (
                          <span className="text-muted-foreground">
                            {room.units.length} unit:{" "}
                            <strong className="font-medium text-foreground">
                              {room.units.map((u) => u.unit_label).join(", ")}
                            </strong>
                          </span>
                        ) : null}
                      </div>

                      {room.facilities.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {room.facilities.map((item) => (
                            <span
                              key={item}
                              className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-[0.6875rem] text-muted-foreground"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      ) : room.highlights.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {room.highlights.map((item) => (
                            <span
                              key={item}
                              className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-[0.6875rem] text-muted-foreground"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(room)}
                      >
                        {room.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => openEditDialog(room)}
                        data-testid={`edit-room-${room.slug}`}
                      >
                        <PencilIcon data-icon="inline-start" strokeWidth={1.5} />
                        Ubah
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isBusy}
                        aria-label={`Hapus ${room.name}`}
                        onClick={() => setDeleteTarget(room)}
                        className="text-status-danger-foreground hover:bg-status-danger"
                      >
                        <Trash2Icon strokeWidth={1.5} />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Dialog Tambah / Ubah Tipe Kamar */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(nextOpen) => {
          if (!isSaving) {
            setDialogOpen(nextOpen);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingRoom
                ? `Ubah Tipe Kamar: ${editingRoom.name}`
                : "Tambah Tipe Kamar Baru"}
            </DialogTitle>
            <DialogDescription>
              Atur nama, tarif per malam, kapasitas tamu, dan keunggulan kamar.
              Isi tarif hari biasa &amp; akhir pekan dengan nominal sama bila
              ingin menerapkan harga flat.
            </DialogDescription>
          </DialogHeader>

          <form
            id="room-editor-form"
            onSubmit={handleSaveRoom}
            noValidate
            className="flex flex-col gap-4"
          >
            {formError ? (
              <Alert variant="destructive">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Gagal Menyimpan</AlertTitle>
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup className="gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
                  <FieldLabel htmlFor="room-name">Nama Tipe Kamar</FieldLabel>
                  <Input
                    id="room-name"
                    value={formState.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setFormState((prev) => ({
                        ...prev,
                        name: nextName,
                        slug: slugTouched ? prev.slug : slugifyRoomName(nextName),
                      }));
                    }}
                    placeholder="Contoh: Kamar Premier View"
                    disabled={isSaving}
                  />
                  {fieldErrors.name?.[0] ? (
                    <FieldError>{fieldErrors.name[0]}</FieldError>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(fieldErrors.slug) || undefined}>
                  <FieldLabel htmlFor="room-slug">Slug URL</FieldLabel>
                  <Input
                    id="room-slug"
                    value={formState.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setFormState((prev) => ({
                        ...prev,
                        slug: e.target.value.toLowerCase(),
                      }));
                    }}
                    placeholder="kamar-premier-view"
                    disabled={isSaving}
                  />
                  {fieldErrors.slug?.[0] ? (
                    <FieldError>{fieldErrors.slug[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.weekdayPrice) || undefined}
                >
                  <FieldLabel htmlFor="room-weekday-price">
                    Tarif Hari Biasa (Rp)
                  </FieldLabel>
                  <Input
                    id="room-weekday-price"
                    type="number"
                    min={0}
                    step={25000}
                    value={formState.weekdayPrice}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        weekdayPrice: e.target.value,
                      }))
                    }
                    disabled={isSaving}
                    className="tabular-nums"
                  />
                  {fieldErrors.weekdayPrice?.[0] ? (
                    <FieldError>{fieldErrors.weekdayPrice[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.weekendPrice) || undefined}
                >
                  <FieldLabel htmlFor="room-weekend-price">
                    Tarif Akhir Pekan (Rp)
                  </FieldLabel>
                  <Input
                    id="room-weekend-price"
                    type="number"
                    min={0}
                    step={25000}
                    value={formState.weekendPrice}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        weekendPrice: e.target.value,
                      }))
                    }
                    disabled={isSaving}
                    className="tabular-nums"
                  />
                  {fieldErrors.weekendPrice?.[0] ? (
                    <FieldError>{fieldErrors.weekendPrice[0]}</FieldError>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(fieldErrors.maxGuests) || undefined}>
                  <FieldLabel htmlFor="room-max-guests">
                    Kapasitas Maksimal (Tamu)
                  </FieldLabel>
                  <Input
                    id="room-max-guests"
                    type="number"
                    min={1}
                    max={20}
                    value={formState.maxGuests}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        maxGuests: e.target.value,
                      }))
                    }
                    disabled={isSaving}
                    className="tabular-nums"
                  />
                  {fieldErrors.maxGuests?.[0] ? (
                    <FieldError>{fieldErrors.maxGuests[0]}</FieldError>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(fieldErrors.bedType) || undefined}>
                  <FieldLabel htmlFor="room-bed-type">
                    Tipe Tempat Tidur
                  </FieldLabel>
                  <Input
                    id="room-bed-type"
                    value={formState.bedType}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        bedType: e.target.value,
                      }))
                    }
                    placeholder="Double Bed / Queen Bed Quilted"
                    disabled={isSaving}
                  />
                  {fieldErrors.bedType?.[0] ? (
                    <FieldError>{fieldErrors.bedType[0]}</FieldError>
                  ) : null}
                </Field>
              </div>

              <Field
                data-invalid={Boolean(fieldErrors.shortDescription) || undefined}
              >
                <FieldLabel htmlFor="room-short-desc">
                  Ringkasan Singkat (Kartu Katalog)
                </FieldLabel>
                <Textarea
                  id="room-short-desc"
                  rows={2}
                  value={formState.shortDescription}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      shortDescription: e.target.value,
                    }))
                  }
                  disabled={isSaving}
                />
                {fieldErrors.shortDescription?.[0] ? (
                  <FieldError>{fieldErrors.shortDescription[0]}</FieldError>
                ) : null}
              </Field>

              <Field
                data-invalid={Boolean(fieldErrors.description) || undefined}
              >
                <FieldLabel htmlFor="room-full-desc">
                  Deskripsi Lengkap Kamar
                </FieldLabel>
                <Textarea
                  id="room-full-desc"
                  rows={3}
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  disabled={isSaving}
                />
                {fieldErrors.description?.[0] ? (
                  <FieldError>{fieldErrors.description[0]}</FieldError>
                ) : null}
              </Field>

              <Field>
                <FieldLabel htmlFor="room-facilities">
                  Daftar Fasilitas Kamar (1 item per baris atau pisahkan koma)
                </FieldLabel>
                <Textarea
                  id="room-facilities"
                  rows={4}
                  value={formState.facilitiesText}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      facilitiesText: e.target.value,
                    }))
                  }
                  placeholder={"Wi-Fi\nTelevisi\nKasur\nAir hangat\nView telaga"}
                  disabled={isSaving}
                />
                <FieldDescription>
                  Tampil lengkap sebagai daftar centang di kartu tipe kamar dan
                  halaman booking (maksimal 25 item).
                </FieldDescription>
              </Field>

              {!editingRoom ? (
                <Field>
                  <FieldLabel htmlFor="room-unit-numbers">
                    Nomor Unit Kamar Fisik (Pisahkan dengan koma)
                  </FieldLabel>
                  <Input
                    id="room-unit-numbers"
                    value={formState.unitNumbersText}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        unitNumbersText: e.target.value,
                      }))
                    }
                    placeholder="Contoh: 12, 13, 14"
                    disabled={isSaving}
                  />
                  <FieldDescription>
                    Tiap nomor menjadi 1 stok kamar fisik di kalender &amp;
                    booking. Kosongkan untuk membuat 1 unit default otomatis.
                  </FieldDescription>
                </Field>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <Field className="sm:col-span-9">
                  <FieldLabel htmlFor="room-highlights">
                    Keunggulan Singkat (Pisahkan dengan koma)
                  </FieldLabel>
                  <Input
                    id="room-highlights"
                    value={formState.highlightsText}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        highlightsText: e.target.value,
                      }))
                    }
                    placeholder="View Telaga, Air Hangat, Free Drink, Wi-Fi"
                    disabled={isSaving}
                  />
                  <FieldDescription>
                    Maksimal 8 poin singkat yang tampil sebagai tag di kartu
                    kamar.
                  </FieldDescription>
                </Field>

                <Field
                  className="sm:col-span-3"
                  data-invalid={Boolean(fieldErrors.sortOrder) || undefined}
                >
                  <FieldLabel htmlFor="room-sort-order">Urutan</FieldLabel>
                  <Input
                    id="room-sort-order"
                    type="number"
                    min={0}
                    max={999}
                    value={formState.sortOrder}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        sortOrder: e.target.value,
                      }))
                    }
                    disabled={isSaving}
                    className="tabular-nums"
                  />
                </Field>
              </div>

              <Field orientation="horizontal">
                <Checkbox
                  id="room-is-active"
                  checked={formState.isActive}
                  onCheckedChange={(checked) =>
                    setFormState((prev) => ({
                      ...prev,
                      isActive: checked === true,
                    }))
                  }
                  disabled={isSaving}
                />
                <FieldContent>
                  <FieldLabel
                    htmlFor="room-is-active"
                    className="cursor-pointer font-medium"
                  >
                    Tampilkan tipe kamar ini di halaman publik &amp; booking
                  </FieldLabel>
                </FieldContent>
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter>
            <DialogClose
              render={
                <Button type="button" variant="outline" disabled={isSaving} />
              }
            >
              Batal
            </DialogClose>
            <Button
              type="submit"
              form="room-editor-form"
              disabled={isSaving}
              data-testid="save-room-button"
            >
              {isSaving ? <Spinner data-icon="inline-start" /> : null}
              {isSaving ? "Menyimpan..." : "Simpan Tipe Kamar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus */}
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
            <DialogTitle>Hapus Tipe Kamar?</DialogTitle>
            <DialogDescription>
              Anda akan menghapus{" "}
              <strong className="text-foreground">{deleteTarget?.name}</strong>.
              Tipe kamar yang sudah memiliki riwayat pemesanan tidak dapat
              dihapus (nonaktifkan saja).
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
            >
              {isDeleting ? <Spinner data-icon="inline-start" /> : null}
              {isDeleting ? "Menghapus..." : "Hapus Tipe Kamar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
