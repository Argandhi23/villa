"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { VillaLogoMark } from "@/components/shared/villa-logo";
import { Button } from "@/components/ui/button";
import {
  buildQuickAvailabilityHref,
  getTodayIsoInTimeZone,
  safeAddDaysIso,
} from "@/features/villa/villa-utils";

const AVAILABILITY_WINDOW_DAYS = 365;
const FALLBACK_MAX_ISO_DATE = "9999-12-31";
const MOBILE_STICKY_PATHS = new Set(["/", "/galeri"]);

const subscribeNoop = () => () => {};

interface FloatingConciergeDockProps {
  villaName: string;
  whatsappUrl: string | null;
  maxNightsOnline?: number;
  timezone?: string;
}

/**
 * Mengadaptasi ciri khas Vilarian:
 * 1. Floating sticky bar cek tanggal di bawah layar desktop pada Beranda (/).
 * 2. Tombol emblem bulat pengelola (WhatsApp) di pojok kanan bawah seluruh halaman publik.
 */
export function FloatingConciergeDock({
  villaName,
  whatsappUrl,
  maxNightsOnline,
  timezone,
}: FloatingConciergeDockProps) {
  const pathname = usePathname();
  const router = useRouter();

  const todayIso = useSyncExternalStore(
    subscribeNoop,
    () => getTodayIsoInTimeZone(timezone),
    () => ""
  );

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const maxCheckIn =
    safeAddDaysIso(todayIso, AVAILABILITY_WINDOW_DAYS) ?? FALLBACK_MAX_ISO_DATE;
  const maxCheckOut =
    safeAddDaysIso(todayIso, AVAILABILITY_WINDOW_DAYS + 1) ??
    FALLBACK_MAX_ISO_DATE;
  const minCheckOut =
    safeAddDaysIso(checkIn, 1) ?? safeAddDaysIso(todayIso, 1) ?? undefined;

  const showFloatingDateBar = pathname === "/";
  const hasMobileBottomBar = MOBILE_STICKY_PATHS.has(pathname);

  function handleCheckInChange(nextValue: string) {
    setCheckIn(nextValue);
    setErrorMessage(null);
    if (nextValue && (!checkOut || checkOut <= nextValue)) {
      const nextDay = safeAddDaysIso(nextValue, 1);
      if (nextDay) {
        setCheckOut(nextDay);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = buildQuickAvailabilityHref({
      checkIn,
      checkOut,
      todayIso: todayIso || undefined,
      maxCheckInIso: todayIso ? maxCheckIn : undefined,
      maxNightsOnline,
    });

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    setErrorMessage(null);
    router.push(result.href);
  }

  return (
    <>
      {/* Desktop & Tablet Floating Sticky Date Bar (Beranda '/') — beri ruang aman di kanan untuk tombol WA */}
      {showFloatingDateBar ? (
        <div
          data-testid="floating-availability-dock"
          className="pointer-events-none fixed inset-x-0 bottom-5 z-30 hidden justify-center md:flex md:pr-24 md:pl-5 lg:px-24"
        >
          <div className="pointer-events-auto flex w-full max-w-xl flex-col gap-1.5 lg:max-w-2xl">
            {errorMessage ? (
              <p
                role="alert"
                className="mx-auto rounded-full border border-status-danger-border bg-status-danger px-4 py-1 text-xs font-medium text-status-danger-foreground"
              >
                {errorMessage}
              </p>
            ) : null}

            <form
              onSubmit={handleSubmit}
              noValidate
              aria-label="Cek cepat tanggal menginap"
              className="flex items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm lg:gap-2.5"
            >
              <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-border bg-secondary/55 px-3 py-2 transition-colors focus-within:border-primary focus-within:bg-card lg:gap-2 lg:px-4">
                <span className="shrink-0 text-[0.6875rem] font-semibold tracking-[0.04em] whitespace-nowrap text-muted-foreground uppercase">
                  Check-in
                </span>
                <input
                  type="date"
                  name="floatingCheckIn"
                  aria-label="Tanggal check-in"
                  value={checkIn}
                  min={todayIso || undefined}
                  max={maxCheckIn}
                  onChange={(event) => handleCheckInChange(event.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs font-medium text-foreground tabular-nums outline-none lg:text-sm"
                />
              </label>

              <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-border bg-secondary/55 px-3 py-2 transition-colors focus-within:border-primary focus-within:bg-card lg:gap-2 lg:px-4">
                <span className="shrink-0 text-[0.6875rem] font-semibold tracking-[0.04em] whitespace-nowrap text-muted-foreground uppercase">
                  Check-out
                </span>
                <input
                  type="date"
                  name="floatingCheckOut"
                  aria-label="Tanggal check-out"
                  value={checkOut}
                  min={minCheckOut}
                  max={maxCheckOut}
                  onChange={(event) => {
                    setCheckOut(event.target.value);
                    setErrorMessage(null);
                  }}
                  className="w-full min-w-0 bg-transparent text-xs font-medium text-foreground tabular-nums outline-none lg:text-sm"
                />
              </label>

              <Button
                type="submit"
                size="default"
                className="h-10 shrink-0 rounded-full px-4 whitespace-nowrap lg:px-6"
              >
                <SearchIcon data-icon="inline-start" strokeWidth={1.75} />
                Cek Jadwal
              </Button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Floating WhatsApp Concierge Emblem (pojok kanan bawah) */}
      {whatsappUrl ? (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="floating-whatsapp-button"
          aria-label={`Chat pengelola ${villaName} via WhatsApp`}
          title={`Chat Admin ${villaName} via WhatsApp`}
          className={
            hasMobileBottomBar
              ? "group fixed right-4 bottom-20 z-40 inline-flex size-12 items-center justify-center rounded-full border border-primary-hover bg-primary text-primary-foreground shadow-sm transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40 md:right-5 md:bottom-5 md:size-13"
              : "group fixed right-4 bottom-5 z-40 inline-flex size-12 items-center justify-center rounded-full border border-primary-hover bg-primary text-primary-foreground shadow-sm transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40 md:right-5 md:size-13"
          }
        >
          <VillaLogoMark variant="plain" className="size-6" />
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 size-3.5 rounded-full border-2 border-card bg-status-confirmed-foreground"
          />
        </a>
      ) : null}
    </>
  );
}
