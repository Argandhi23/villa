"use client";

import { useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  PencilIcon,
  PlusIcon,
  StarIcon,
  Trash2Icon,
} from "lucide-react";
import { cn } from "cn";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  createVillaFacilityAction,
  deleteVillaFacilityAction,
  reorderVillaFacilityAction,
  toggleVillaFacilityFlagAction,
  updateVillaFacilityAction,
} from "@/features/villa/admin-actions";
import { FACILITY_ICON_OPTIONS } from "@/features/villa/admin-schemas";
import type { AdminVillaFacility } from "@/features/villa/admin-types";
import {
  FacilityIcon,
  resolveFacilityIconKey,
  type FacilityIconKey,
} from "@/features/villa/facility-icon";
import { formatNumberId } from "@/lib/format";

interface AdminFacilitiesTabProps {
  facilities: AdminVillaFacility[];
}

export function AdminFacilitiesTab({ facilities }: AdminFacilitiesTabProps) {
  const [prevServerFacilities, setPrevServerFacilities] = useState(facilities);
  const [localFacilities, setLocalFacilities] =
    useState<AdminVillaFacility[]>(facilities);

  if (facilities !== prevServerFacilities) {
    setPrevServerFacilities(facilities);
    setLocalFacilities(facilities);
  }

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Dialog Tambah / Edit
  const [formOpen, setFormOpen] = useState(false);
  const [editingFacility, setEditingFacility] =
    useState<AdminVillaFacility | null>(null);
  const [name, setName] = useState("");
  const [iconName, setIconName] = useState<FacilityIconKey>("check");
  const [description, setDescription] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState("1");
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Dialog Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState<AdminVillaFacility | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const activeCount = localFacilities.filter((item) => item.is_active).length;
  const featuredCount = localFacilities.filter(
    (item) => item.is_active && item.is_featured
  ).length;

  const selectedIconOption =
    FACILITY_ICON_OPTIONS.find((item) => item.key === iconName) ??
    FACILITY_ICON_OPTIONS[FACILITY_ICON_OPTIONS.length - 1];

  function openCreateDialog() {
    const maxSort = localFacilities.reduce(
      (max, item) => Math.max(max, item.sort_order),
      0
    );
    setEditingFacility(null);
    setName("");
    setIconName("check");
    setDescription("");
    setIsFeatured(false);
    setIsActive(true);
    setSortOrder(String(maxSort + 1));
    setFormError(null);
    setFieldErrors({});
    setFormOpen(true);
  }

  function openEditDialog(facility: AdminVillaFacility) {
    setEditingFacility(facility);
    setName(facility.name);
    setIconName(resolveFacilityIconKey(facility.icon_name));
    setDescription(facility.description ?? "");
    setIsFeatured(facility.is_featured);
    setIsActive(facility.is_active);
    setSortOrder(String(facility.sort_order));
    setFormError(null);
    setFieldErrors({});
    setFormOpen(true);
  }

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setBannerError(null);
    setBannerSuccess(null);
    setIsSubmittingForm(true);

    const payload = {
      name,
      iconName,
      description,
      isFeatured,
      isActive,
      sortOrder,
    };

    const result = editingFacility
      ? await updateVillaFacilityAction({
          id: editingFacility.id,
          ...payload,
        })
      : await createVillaFacilityAction(payload);

    if (!result.ok) {
      setFormError(result.message);
      setFieldErrors(result.fieldErrors ?? {});
      setIsSubmittingForm(false);
      return;
    }

    const saved = result.data;
    setLocalFacilities((prev) => {
      const next = editingFacility
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [...prev, saved];
      return next.sort(
        (a, b) =>
          a.sort_order - b.sort_order ||
          a.created_at.localeCompare(b.created_at)
      );
    });
    setIsSubmittingForm(false);
    setFormOpen(false);
    setBannerSuccess(
      editingFacility
        ? `Fasilitas "${saved.name}" berhasil diperbarui.`
        : `Fasilitas "${saved.name}" berhasil ditambahkan.`
    );
  }

  async function handleToggleFlag(
    facility: AdminVillaFacility,
    field: "is_featured" | "is_active"
  ) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyId(facility.id);

    const nextValue =
      field === "is_featured" ? !facility.is_featured : !facility.is_active;
    const previousList = localFacilities;

    // Optimistic update instan agar toggle terasa responsif seketika
    setLocalFacilities((prev) =>
      prev.map((item) =>
        item.id === facility.id ? { ...item, [field]: nextValue } : item
      )
    );

    const result = await toggleVillaFacilityFlagAction({
      facilityId: facility.id,
      field,
      value: nextValue,
    });

    setBusyId(null);

    if (!result.ok) {
      setLocalFacilities(previousList);
      setBannerError(result.message);
      return;
    }

    setLocalFacilities((prev) =>
      prev.map((item) => (item.id === result.data.id ? result.data : item))
    );
    setBannerSuccess(
      field === "is_featured"
        ? `Status unggulan fasilitas "${facility.name}" diperbarui.`
        : `Status aktif fasilitas "${facility.name}" diperbarui.`
    );
  }

  async function handleReorder(
    facility: AdminVillaFacility,
    direction: "up" | "down"
  ) {
    const currentIndex = localFacilities.findIndex(
      (item) => item.id === facility.id
    );
    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= localFacilities.length
    ) {
      return;
    }

    setBannerError(null);
    setBannerSuccess(null);
    setBusyId(facility.id);

    const previousList = localFacilities;
    const optimisticList = [...localFacilities];
    const [moved] = optimisticList.splice(currentIndex, 1);
    optimisticList.splice(targetIndex, 0, moved);
    const normalizedOptimistic = optimisticList.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));

    // Optimistic reorder instan
    setLocalFacilities(normalizedOptimistic);

    const result = await reorderVillaFacilityAction({
      facilityId: facility.id,
      direction,
    });

    setBusyId(null);

    if (!result.ok) {
      setLocalFacilities(previousList);
      setBannerError(result.message);
      return;
    }

    if (result.data.changed) {
      setBannerSuccess(`Urutan fasilitas "${facility.name}" diperbarui.`);
    } else {
      setLocalFacilities(previousList);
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
    const removedName = deleteTarget.name;
    const result = await deleteVillaFacilityAction({
      facilityId: targetId,
    });

    setIsDeleting(false);

    if (!result.ok) {
      setBannerError(result.message);
      setDeleteTarget(null);
      return;
    }

    setLocalFacilities((prev) => prev.filter((item) => item.id !== targetId));
    setDeleteTarget(null);
    setBannerSuccess(`Fasilitas "${removedName}" telah dihapus.`);
  }

  return (
    <div className="flex flex-col gap-5" data-testid="settings-facilities-panel">
      {bannerError ? (
        <Alert variant="destructive" data-testid="settings-facilities-error">
          <AlertCircleIcon strokeWidth={1.5} />
          <AlertTitle>Gagal Memproses Fasilitas</AlertTitle>
          <AlertDescription>{bannerError}</AlertDescription>
        </Alert>
      ) : null}

      {bannerSuccess ? (
        <Alert
          data-testid="settings-facilities-success"
          className="border-status-confirmed-border bg-status-confirmed text-status-confirmed-foreground *:data-[slot=alert-description]:text-status-confirmed-foreground/90"
        >
          <CheckCircle2Icon strokeWidth={1.5} />
          <AlertTitle>Fasilitas Diperbarui</AlertTitle>
          <AlertDescription>{bannerSuccess}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="gap-0 py-0">
        <CardHeader className="border-b border-border py-5">
          <CardTitle>Daftar Fasilitas Villa</CardTitle>
          <CardDescription className="tabular-nums">
            Total {formatNumberId(localFacilities.length)} fasilitas (
            {formatNumberId(activeCount)} aktif &bull;{" "}
            {formatNumberId(featuredCount)} unggulan tampil di beranda).
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              size="sm"
              onClick={openCreateDialog}
              data-testid="add-facility-button"
            >
              <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
              Tambah Fasilitas
            </Button>
          </CardAction>
        </CardHeader>

        {localFacilities.length === 0 ? (
          <CardContent className="py-10 text-center">
            <div className="mx-auto flex max-w-md flex-col items-center gap-3">
              <p className="text-base font-semibold text-foreground">
                Belum ada fasilitas terdaftar
              </p>
              <p className="text-sm text-muted-foreground">
                Tambahkan fasilitas nyata yang tersedia di villa agar tampil
                pada halaman Beranda dan Galeri.
              </p>
              <Button type="button" size="sm" onClick={openCreateDialog}>
                <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
                Tambah Fasilitas Pertama
              </Button>
            </div>
          </CardContent>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table data-testid="admin-facilities-table">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-20">Urutan</TableHead>
                    <TableHead>Fasilitas</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {localFacilities.map((facility, index) => {
                    const isRowBusy = busyId === facility.id;
                    return (
                      <TableRow
                        key={facility.id}
                        data-testid="admin-facility-row"
                        className={cn(!facility.is_active && "opacity-65")}
                      >
                        <TableCell className="tabular-nums">
                          <div className="flex items-center gap-1.5">
                            <span className="w-6 text-xs font-medium text-muted-foreground">
                              #{facility.sort_order}
                            </span>
                            <div className="flex items-center gap-0.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Naikkan urutan ${facility.name}`}
                                disabled={index === 0 || isRowBusy}
                                onClick={() => handleReorder(facility, "up")}
                              >
                                <ChevronUpIcon strokeWidth={1.5} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Turunkan urutan ${facility.name}`}
                                disabled={
                                  index === localFacilities.length - 1 ||
                                  isRowBusy
                                }
                                onClick={() => handleReorder(facility, "down")}
                              >
                                <ChevronDownIcon strokeWidth={1.5} />
                              </Button>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="whitespace-normal">
                          <div className="flex items-start gap-3">
                            <FacilityIcon
                              name={facility.icon_name}
                              className="mt-0.5 size-4 shrink-0 text-primary"
                            />
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium text-foreground">
                                {facility.name}
                              </span>
                              {facility.description ? (
                                <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                  {facility.description}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={
                                facility.is_active ? "confirmed" : "neutral"
                              }
                            >
                              {facility.is_active ? "Aktif" : "Nonaktif"}
                            </Badge>
                            {facility.is_featured ? (
                              <Badge variant="info">Unggulan</Badge>
                            ) : null}
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={isRowBusy}
                              onClick={() =>
                                handleToggleFlag(facility, "is_featured")
                              }
                            >
                              <StarIcon
                                data-icon="inline-start"
                                strokeWidth={1.5}
                              />
                              {facility.is_featured
                                ? "Lepas Unggulan"
                                : "Jadikan Unggulan"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={isRowBusy}
                              onClick={() =>
                                handleToggleFlag(facility, "is_active")
                              }
                            >
                              {facility.is_active ? "Nonaktifkan" : "Aktifkan"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              aria-label={`Ubah ${facility.name}`}
                              disabled={isRowBusy}
                              onClick={() => openEditDialog(facility)}
                            >
                              <PencilIcon strokeWidth={1.5} />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Hapus ${facility.name}`}
                              disabled={isRowBusy}
                              onClick={() => setDeleteTarget(facility)}
                              className="text-status-danger-foreground hover:bg-status-danger"
                            >
                              <Trash2Icon strokeWidth={1.5} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul className="flex flex-col divide-y divide-border md:hidden">
              {localFacilities.map((facility, index) => {
                const isRowBusy = busyId === facility.id;
                return (
                  <li
                    key={facility.id}
                    className={cn(
                      "flex flex-col gap-3 p-4",
                      !facility.is_active && "opacity-70"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <FacilityIcon
                          name={facility.icon_name}
                          className="mt-0.5 size-4 shrink-0 text-primary"
                        />
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium text-foreground">
                            {facility.name}
                          </span>
                          {facility.description ? (
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {facility.description}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        #{facility.sort_order}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={facility.is_active ? "confirmed" : "neutral"}
                      >
                        {facility.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                      {facility.is_featured ? (
                        <Badge variant="info">Unggulan</Badge>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Naikkan urutan ${facility.name}`}
                          disabled={index === 0 || isRowBusy}
                          onClick={() => handleReorder(facility, "up")}
                        >
                          <ChevronUpIcon strokeWidth={1.5} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Turunkan urutan ${facility.name}`}
                          disabled={
                            index === localFacilities.length - 1 || isRowBusy
                          }
                          onClick={() => handleReorder(facility, "down")}
                        >
                          <ChevronDownIcon strokeWidth={1.5} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isRowBusy}
                          onClick={() =>
                            handleToggleFlag(facility, "is_featured")
                          }
                        >
                          {facility.is_featured ? "Lepas Unggulan" : "Unggulan"}
                        </Button>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isRowBusy}
                          onClick={() => openEditDialog(facility)}
                        >
                          Ubah
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Hapus ${facility.name}`}
                          disabled={isRowBusy}
                          onClick={() => setDeleteTarget(facility)}
                          className="text-status-danger-foreground hover:bg-status-danger"
                        >
                          <Trash2Icon strokeWidth={1.5} />
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      {/* Dialog Tambah / Edit Fasilitas */}
      <Dialog
        open={formOpen}
        onOpenChange={(nextOpen) => {
          if (!isSubmittingForm) {
            setFormOpen(nextOpen);
          }
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingFacility ? "Ubah Fasilitas" : "Tambah Fasilitas Baru"}
            </DialogTitle>
            <DialogDescription>
              Pilih ikon monokrom yang sesuai dan atur apakah fasilitas ini
              ditampilkan pada daftar unggulan beranda.
            </DialogDescription>
          </DialogHeader>

          <form
            id="facility-form"
            onSubmit={handleFormSubmit}
            noValidate
            data-testid="facility-dialog-form"
            className="flex flex-col gap-4"
          >
            {formError ? (
              <Alert variant="destructive">
                <AlertCircleIcon strokeWidth={1.5} />
                <AlertTitle>Periksa Data Fasilitas</AlertTitle>
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}

            <FieldGroup className="gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field
                  className="sm:col-span-2"
                  data-invalid={Boolean(fieldErrors.name) || undefined}
                >
                  <FieldLabel htmlFor="facility-name">
                    Nama Fasilitas
                  </FieldLabel>
                  <Input
                    id="facility-name"
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Kolam Renang Privat"
                    disabled={isSubmittingForm}
                    aria-invalid={Boolean(fieldErrors.name) || undefined}
                  />
                  {fieldErrors.name?.[0] ? (
                    <FieldError>{fieldErrors.name[0]}</FieldError>
                  ) : null}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.sortOrder) || undefined}
                >
                  <FieldLabel htmlFor="facility-sort-order">Urutan</FieldLabel>
                  <Input
                    id="facility-sort-order"
                    name="sortOrder"
                    type="number"
                    min={0}
                    max={9999}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    disabled={isSubmittingForm}
                    aria-invalid={Boolean(fieldErrors.sortOrder) || undefined}
                    className="tabular-nums"
                  />
                  {fieldErrors.sortOrder?.[0] ? (
                    <FieldError>{fieldErrors.sortOrder[0]}</FieldError>
                  ) : null}
                </Field>
              </div>

              <Field
                data-invalid={Boolean(fieldErrors.description) || undefined}
              >
                <FieldLabel htmlFor="facility-description">
                  Deskripsi Singkat (Opsional)
                </FieldLabel>
                <Textarea
                  id="facility-description"
                  name="description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan singkat yang menjelaskan manfaat fasilitas bagi tamu"
                  disabled={isSubmittingForm}
                  aria-invalid={Boolean(fieldErrors.description) || undefined}
                />
                {fieldErrors.description?.[0] ? (
                  <FieldError>{fieldErrors.description[0]}</FieldError>
                ) : null}
              </Field>

              {/* Pemilih Ikon Monokrom 1.5px + Pratinjau Langsung */}
              <Field data-invalid={Boolean(fieldErrors.iconName) || undefined}>
                <FieldLabel>Ikon Fasilitas</FieldLabel>
                <div className="flex items-center gap-3 rounded-md border border-border bg-secondary/50 px-3.5 py-2.5">
                  <FacilityIcon
                    name={iconName}
                    className="size-5 shrink-0 text-primary"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-foreground">
                      {selectedIconOption.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Kode ikon: {iconName}
                    </span>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Pilih ikon fasilitas"
                  className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto rounded-md border border-border bg-background p-2 sm:grid-cols-3"
                >
                  {FACILITY_ICON_OPTIONS.map((option) => {
                    const isSelected = option.key === iconName;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        disabled={isSubmittingForm}
                        aria-pressed={isSelected}
                        data-testid={`facility-icon-${option.key}`}
                        onClick={() => setIconName(option.key)}
                        className={cn(
                          "flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors duration-150 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25",
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-transparent bg-card text-foreground hover:border-border hover:bg-secondary"
                        )}
                      >
                        <FacilityIcon
                          name={option.key}
                          className="size-4 shrink-0"
                        />
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.iconName?.[0] ? (
                  <FieldError>{fieldErrors.iconName[0]}</FieldError>
                ) : null}
              </Field>

              <Field orientation="horizontal">
                <Checkbox
                  id="facility-is-featured"
                  checked={isFeatured}
                  onCheckedChange={(checked) => setIsFeatured(checked === true)}
                  disabled={isSubmittingForm}
                />
                <FieldContent>
                  <FieldLabel
                    htmlFor="facility-is-featured"
                    className="cursor-pointer font-medium"
                  >
                    Tandai sebagai Fasilitas Unggulan
                  </FieldLabel>
                  <FieldDescription>
                    Hingga 6 fasilitas unggulan aktif akan ditampilkan di
                    halaman Beranda.
                  </FieldDescription>
                </FieldContent>
              </Field>

              <Field orientation="horizontal">
                <Checkbox
                  id="facility-is-active"
                  checked={isActive}
                  onCheckedChange={(checked) => setIsActive(checked === true)}
                  disabled={isSubmittingForm}
                />
                <FieldContent>
                  <FieldLabel
                    htmlFor="facility-is-active"
                    className="cursor-pointer font-medium"
                  >
                    Tampilkan di Website Publik (Aktif)
                  </FieldLabel>
                  <FieldDescription>
                    Nonaktifkan sementara jika fasilitas sedang dalam perbaikan.
                  </FieldDescription>
                </FieldContent>
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmittingForm}
                />
              }
            >
              Batal
            </DialogClose>
            <Button
              type="submit"
              form="facility-form"
              disabled={isSubmittingForm}
              data-testid="submit-facility-button"
            >
              {isSubmittingForm ? <Spinner data-icon="inline-start" /> : null}
              {isSubmittingForm
                ? "Menyimpan..."
                : editingFacility
                  ? "Simpan Perubahan"
                  : "Tambah Fasilitas"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Fasilitas */}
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
            <DialogTitle>Hapus Fasilitas?</DialogTitle>
            <DialogDescription>
              Fasilitas{" "}
              <span className="font-medium text-foreground">
                {deleteTarget?.name}
              </span>{" "}
              akan dihapus permanen dari daftar fasilitas villa dan langsung
              hilang dari halaman publik.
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
              data-testid="confirm-delete-facility-button"
            >
              {isDeleting ? <Spinner data-icon="inline-start" /> : null}
              {isDeleting ? "Menghapus..." : "Hapus Fasilitas"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
