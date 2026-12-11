"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { RotateCcwIcon, SearchIcon } from "lucide-react";
import { BOOKING_STATUS_META } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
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
import { ADMIN_BOOKING_STATUS_OPTIONS } from "@/features/booking/admin-schemas";
import type { PublicVillaRoom } from "@/features/villa/types";
import type { BookingStatus } from "@/types/action";

interface AdminBookingFiltersProps {
  initialQ: string;
  initialStatus: BookingStatus | "all";
  initialRoomId?: string;
  rooms?: PublicVillaRoom[];
  initialFrom: string;
  initialTo: string;
}

export function AdminBookingFilters({
  initialQ,
  initialStatus,
  initialRoomId = "all",
  rooms = [],
  initialFrom,
  initialTo,
}: AdminBookingFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [prevInitialStatus, setPrevInitialStatus] = useState(initialStatus);
  const [activeStatus, setActiveStatus] = useState<BookingStatus | "all">(
    initialStatus
  );
  if (initialStatus !== prevInitialStatus) {
    setPrevInitialStatus(initialStatus);
    setActiveStatus(initialStatus);
  }

  const [roomId, setRoomId] = useState(initialRoomId);
  const [q, setQ] = useState(initialQ);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);

  function pushFilters(next: {
    q: string;
    status: BookingStatus | "all";
    roomId: string;
    from: string;
    to: string;
  }) {
    setActiveStatus(next.status);
    setRoomId(next.roomId);
    const params = new URLSearchParams();
    if (next.q.trim()) {
      params.set("q", next.q.trim());
    }
    if (next.status !== "all") {
      params.set("status", next.status);
    }
    if (next.roomId && next.roomId !== "all") {
      params.set("kamar", next.roomId);
    }
    if (next.from) {
      params.set("from", next.from);
    }
    if (next.to) {
      params.set("to", next.to);
    }

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/admin/pemesanan?${qs}` : "/admin/pemesanan");
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    pushFilters({ q, status: activeStatus, roomId, from, to });
  }

  function handleReset() {
    setQ("");
    setFrom("");
    setTo("");
    setRoomId("all");
    setActiveStatus("all");
    startTransition(() => {
      router.push("/admin/pemesanan");
    });
  }

  const hasActiveFilters =
    Boolean(initialQ) ||
    initialStatus !== "all" ||
    initialRoomId !== "all" ||
    Boolean(initialFrom) ||
    Boolean(initialTo);

  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
      aria-busy={isPending || undefined}
    >
      {/* Tab / Pill Filter Status */}
      <div
        role="group"
        aria-label="Filter status pemesanan"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => pushFilters({ q, status: "all", roomId, from, to })}
          aria-pressed={activeStatus === "all"}
          className={cn(
            "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
            activeStatus === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          Semua
        </button>

        {ADMIN_BOOKING_STATUS_OPTIONS.map((statusOption) => {
          const isActive = activeStatus === statusOption;
          return (
            <button
              key={statusOption}
              type="button"
              onClick={() =>
                pushFilters({ q, status: statusOption, roomId, from, to })
              }
              aria-pressed={isActive}
              className={cn(
                "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              {BOOKING_STATUS_META[statusOption].label}
            </button>
          );
        })}

        {isPending ? (
          <span className="ml-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Spinner className="size-3.5" />
            Memuat...
          </span>
        ) : null}
      </div>

      {/* Pencarian + Filter Tipe Kamar + Rentang Check-in */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
      >
        <div className="flex flex-col gap-1 md:col-span-4">
          <label
            htmlFor="admin-booking-search"
            className="text-xs font-medium text-muted-foreground"
          >
            Cari Nama, Kode Booking, atau WhatsApp
          </label>
          <div className="relative">
            <SearchIcon
              strokeWidth={1.5}
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="admin-booking-search"
              type="search"
              placeholder="Contoh: VPR-2611, Budi, atau 0812..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {rooms.length > 0 ? (
          <div className="flex flex-col gap-1 md:col-span-2">
            <label
              htmlFor="admin-filter-room"
              className="text-xs font-medium text-muted-foreground"
            >
              Tipe Kamar
            </label>
            <Select
              value={roomId}
              onValueChange={(value) => {
                if (value) {
                  pushFilters({ q, status: activeStatus, roomId: value, from, to });
                }
              }}
            >
              <SelectTrigger id="admin-filter-room" className="w-full">
                <SelectValue>
                  {roomId === "all"
                    ? "Semua Kamar"
                    : (rooms.find((r) => r.id === roomId)?.name ??
                      "Semua Kamar")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Semua Kamar</SelectItem>
                  {rooms.map((room) => (
                    <SelectItem key={room.id} value={room.id}>
                      {room.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div className="flex flex-col gap-1 md:col-span-2">
          <label
            htmlFor="admin-filter-from"
            className="text-xs font-medium text-muted-foreground"
          >
            Check-in Dari
          </label>
          <Input
            id="admin-filter-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="tabular-nums"
          />
        </div>

        <div className="flex flex-col gap-1 md:col-span-2">
          <label
            htmlFor="admin-filter-to"
            className="text-xs font-medium text-muted-foreground"
          >
            Check-in Sampai
          </label>
          <Input
            id="admin-filter-to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="tabular-nums"
          />
        </div>

        <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
          <Button type="submit" variant="default" className="flex-1 md:flex-none">
            Terapkan
          </Button>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              aria-label="Reset semua filter"
            >
              <RotateCcwIcon data-icon="inline-start" strokeWidth={1.5} />
              Reset
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
