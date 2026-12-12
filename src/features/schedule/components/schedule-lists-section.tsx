"use client";

import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  BanIcon,
  PencilIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  deleteBlockedDateAction,
  deleteSpecialRateAction,
} from "@/features/schedule/actions";
import { getBlockedInclusiveLastNight } from "@/features/schedule/calendar-helpers";
import type {
  ScheduleBlockedDate,
  ScheduleSpecialRate,
} from "@/features/schedule/types";
import type { PublicVillaRoom } from "@/features/villa/types";
import {
  formatDateId,
  formatNumberId,
  formatRupiah,
} from "@/lib/format";

interface ScheduleListsSectionProps {
  todayIso: string;
  rooms?: PublicVillaRoom[];
  blockedDates: ScheduleBlockedDate[];
  specialRates: ScheduleSpecialRate[];
  onOpenNewBlock: () => void;
  onOpenNewSpecialRate: () => void;
  onEditSpecialRate: (rate: ScheduleSpecialRate) => void;
}

export function ScheduleListsSection({
  todayIso,
  rooms = [],
  blockedDates,
  specialRates,
  onOpenNewBlock,
  onOpenNewSpecialRate,
  onEditSpecialRate,
}: ScheduleListsSectionProps) {
  const roomNameById = useMemo(
    () => new Map(rooms.map((r) => [r.id, r.name])),
    [rooms]
  );
  const unitLabelById = useMemo(
    () =>
      new Map(
        rooms.flatMap((r) =>
          (r.units ?? []).map((u) => [u.id, u.unit_label] as const)
        )
      ),
    [rooms]
  );
  const [prevBlockedDates, setPrevBlockedDates] = useState(blockedDates);
  const [localBlockedDates, setLocalBlockedDates] = useState(blockedDates);
  if (blockedDates !== prevBlockedDates) {
    setPrevBlockedDates(blockedDates);
    setLocalBlockedDates(blockedDates);
  }

  const [prevSpecialRates, setPrevSpecialRates] = useState(specialRates);
  const [localSpecialRates, setLocalSpecialRates] = useState(specialRates);
  if (specialRates !== prevSpecialRates) {
    setPrevSpecialRates(specialRates);
    setLocalSpecialRates(specialRates);
  }

  const [confirmBlockDelete, setConfirmBlockDelete] =
    useState<ScheduleBlockedDate | null>(null);
  const [confirmRateDelete, setConfirmRateDelete] =
    useState<ScheduleSpecialRate | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const sortedBlockedDates = useMemo(() => {
    const activeOrUpcoming = localBlockedDates.filter(
      (item) => item.end_date > todayIso
    );
    const past = localBlockedDates
      .filter((item) => item.end_date <= todayIso)
      .reverse();
    return [...activeOrUpcoming, ...past];
  }, [localBlockedDates, todayIso]);

  const sortedSpecialRates = useMemo(() => {
    const activeOrUpcoming = localSpecialRates.filter(
      (item) => item.rate_date >= todayIso
    );
    const past = localSpecialRates
      .filter((item) => item.rate_date < todayIso)
      .reverse();
    return [...activeOrUpcoming, ...past];
  }, [localSpecialRates, todayIso]);

  async function handleConfirmDeleteBlock() {
    if (!confirmBlockDelete) return;
    setDeleteError(null);
    setIsDeleting(true);

    const targetId = confirmBlockDelete.id;
    const result = await deleteBlockedDateAction({ id: targetId });
    if (!result.ok) {
      setDeleteError(result.message);
      setIsDeleting(false);
      return;
    }

    setLocalBlockedDates((prev) => prev.filter((item) => item.id !== targetId));
    setIsDeleting(false);
    setConfirmBlockDelete(null);
  }

  async function handleConfirmDeleteSpecialRate() {
    if (!confirmRateDelete) return;
    setDeleteError(null);
    setIsDeleting(true);

    const targetId = confirmRateDelete.id;
    const result = await deleteSpecialRateAction({
      id: targetId,
      rateDate: confirmRateDelete.rate_date,
      roomId: confirmRateDelete.room_id ?? "",
    });
    if (!result.ok) {
      setDeleteError(result.message);
      setIsDeleting(false);
      return;
    }

    setLocalSpecialRates((prev) => prev.filter((item) => item.id !== targetId));
    setIsDeleting(false);
    setConfirmRateDelete(null);
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Daftar Blokir Tanggal */}
        <Card data-testid="blocked-dates-list-card">
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <BanIcon
                strokeWidth={1.5}
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <span>Daftar Blokir Tanggal</span>
            </CardTitle>
            <CardDescription className="tabular-nums">
              {formatNumberId(localBlockedDates.length)} rentang blokir tercatat
              (perawatan, renovasi, atau pemakaian pemilik).
            </CardDescription>
            <CardAction>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenNewBlock}
                data-testid="add-blocked-date-list-button"
              >
                <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
                Blokir
              </Button>
            </CardAction>
          </CardHeader>

          <CardContent className="p-0">
            {sortedBlockedDates.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-5 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  Belum ada tanggal yang diblokir
                </p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  Tambahkan blokir tanggal saat villa sedang dalam perawatan
                  atau dipakai secara internal.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {sortedBlockedDates.map((item) => {
                  const isPast = item.end_date <= todayIso;
                  const isOngoing =
                    item.start_date <= todayIso && todayIso < item.end_date;
                  const lastNight = getBlockedInclusiveLastNight(
                    item.start_date,
                    item.end_date
                  );

                  return (
                    <li
                      key={item.id}
                      data-testid="blocked-date-row"
                      className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-foreground tabular-nums">
                            {item.nights_count === 1
                              ? formatDateId(item.start_date, {
                                  shortMonth: true,
                                })
                              : `${formatDateId(item.start_date, { shortMonth: true })} – ${formatDateId(lastNight, { shortMonth: true })}`}
                          </span>
                          <Badge variant="neutral" className="tabular-nums">
                            {item.nights_count} malam
                          </Badge>
                          <Badge variant="info">
                            {item.room_unit_id
                              ? `${unitLabelById.get(item.room_unit_id) ?? "Unit"} • ${item.room_id ? (roomNameById.get(item.room_id) ?? "Kamar") : ""}`
                              : item.room_id
                                ? (roomNameById.get(item.room_id) ?? "Kamar")
                                : "Semua Kamar"}
                          </Badge>
                          {isOngoing ? (
                            <Badge variant="pending">Sedang Berlangsung</Badge>
                          ) : isPast ? (
                            <Badge variant="outline">Selesai</Badge>
                          ) : (
                            <Badge variant="secondary">Mendatang</Badge>
                          )}
                        </div>
                        <p className="text-xs text-foreground">{item.reason}</p>
                        <p className="text-[0.6875rem] text-muted-foreground tabular-nums">
                          Buka kembali check-in:{" "}
                          {formatDateId(item.end_date, { shortMonth: true })}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeleteError(null);
                            setConfirmBlockDelete(item);
                          }}
                          className="text-status-danger-foreground hover:bg-status-danger hover:text-status-danger-foreground"
                          aria-label={`Hapus blokir tanggal ${item.start_date}`}
                          data-testid={`delete-blocked-date-${item.id}`}
                        >
                          <Trash2Icon
                            data-icon="inline-start"
                            strokeWidth={1.5}
                          />
                          Hapus
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Daftar Tarif Tanggal Khusus */}
        <Card data-testid="special-rates-list-card">
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <TagIcon
                strokeWidth={1.5}
                className="size-4 text-accent-terracotta"
                aria-hidden="true"
              />
              <span>Daftar Tarif Tanggal Khusus</span>
            </CardTitle>
            <CardDescription className="tabular-nums">
              {formatNumberId(localSpecialRates.length)} tanggal memiliki tarif Peak
              Season / override khusus.
            </CardDescription>
            <CardAction>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenNewSpecialRate}
                data-testid="add-special-rate-list-button"
              >
                <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
                Tarif Khusus
              </Button>
            </CardAction>
          </CardHeader>

          <CardContent className="p-0">
            {sortedSpecialRates.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-5 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  Belum ada tarif tanggal khusus
                </p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  Tetapkan tarif khusus untuk libur nasional, Lebaran, Natal,
                  atau Tahun Baru agar harga di halaman booking otomatis
                  menyesuaikan.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {sortedSpecialRates.map((rate) => {
                  const isPast = rate.rate_date < todayIso;

                  return (
                    <li
                      key={rate.id}
                      data-testid="special-rate-row"
                      className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-foreground tabular-nums">
                            {formatDateId(rate.rate_date, {
                              includeWeekday: true,
                              shortMonth: true,
                            })}
                          </span>
                          <Badge variant="info">
                            {rate.room_id
                              ? (roomNameById.get(rate.room_id) ?? "Kamar")
                              : "Semua Kamar"}
                          </Badge>
                          {isPast ? (
                            <Badge variant="outline">Berlalu</Badge>
                          ) : (
                            <Badge variant="pending">Aktif</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-accent-terracotta tabular-nums">
                            {formatRupiah(rate.nightly_price)} / malam
                          </span>
                          <span className="text-muted-foreground">&bull;</span>
                          <span className="text-foreground">{rate.label}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onEditSpecialRate(rate)}
                          data-testid={`edit-special-rate-${rate.rate_date}`}
                        >
                          <PencilIcon
                            data-icon="inline-start"
                            strokeWidth={1.5}
                          />
                          Ubah
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeleteError(null);
                            setConfirmRateDelete(rate);
                          }}
                          className="text-status-danger-foreground hover:bg-status-danger hover:text-status-danger-foreground"
                          aria-label={`Hapus tarif khusus ${rate.rate_date}`}
                          data-testid={`delete-special-rate-${rate.rate_date}`}
                        >
                          <Trash2Icon
                            data-icon="inline-start"
                            strokeWidth={1.5}
                          />
                          Hapus
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialog Konfirmasi Hapus Blokir Tanggal */}
      <Dialog
        open={confirmBlockDelete !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeleting) {
            setConfirmBlockDelete(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Blokir Tanggal?</DialogTitle>
            <DialogDescription>
              {confirmBlockDelete ? (
                <>
                  Tanggal{" "}
                  <strong className="text-foreground tabular-nums">
                    {formatDateId(confirmBlockDelete.start_date, {
                      shortMonth: true,
                    })}{" "}
                    ({confirmBlockDelete.nights_count} malam)
                  </strong>{" "}
                  dengan alasan &ldquo;{confirmBlockDelete.reason}&rdquo; akan
                  dibuka kembali untuk pemesanan publik.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {deleteError ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Menghapus</AlertTitle>
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter showCloseButton>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDeleteBlock}
              data-testid="confirm-delete-blocked-date"
            >
              {isDeleting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Menghapus...
                </>
              ) : (
                "Ya, Buka Kembali Tanggal"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Tarif Khusus */}
      <Dialog
        open={confirmRateDelete !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeleting) {
            setConfirmRateDelete(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Tarif Tanggal Khusus?</DialogTitle>
            <DialogDescription>
              {confirmRateDelete ? (
                <>
                  Tarif khusus{" "}
                  <strong className="text-foreground tabular-nums">
                    {formatRupiah(confirmRateDelete.nightly_price)}
                  </strong>{" "}
                  ({confirmRateDelete.label}) pada{" "}
                  <strong className="text-foreground tabular-nums">
                    {formatDateId(confirmRateDelete.rate_date, {
                      shortMonth: true,
                    })}
                  </strong>{" "}
                  akan dihapus dan kembali mengikuti tarif reguler.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {deleteError ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Menghapus</AlertTitle>
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter showCloseButton>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDeleteSpecialRate}
              data-testid="confirm-delete-special-rate"
            >
              {isDeleting ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Menghapus...
                </>
              ) : (
                "Ya, Hapus Tarif Khusus"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
