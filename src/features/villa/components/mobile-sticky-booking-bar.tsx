"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";

interface MobileStickyBookingBarProps {
  startingPrice: number | null;
}

const VISIBLE_PATHS = new Set(["/", "/galeri"]);

export function MobileStickyBookingBar({
  startingPrice,
}: MobileStickyBookingBarProps) {
  const pathname = usePathname();

  if (!VISIBLE_PATHS.has(pathname)) {
    return null;
  }

  return (
    <div
      data-testid="mobile-sticky-booking-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          {startingPrice !== null ? (
            <>
              <span className="text-[0.6875rem] leading-tight text-muted-foreground">
                Mulai dari
              </span>
              <span className="truncate text-sm font-semibold text-foreground tabular-nums">
                {formatRupiah(startingPrice)}
                <span className="text-xs font-normal text-muted-foreground">
                  /malam
                </span>
              </span>
            </>
          ) : (
            <span className="truncate text-sm font-medium text-foreground">
              Cek jadwal tersedia
            </span>
          )}
        </div>

        <Button
          size="default"
          className="shrink-0 rounded-full px-5"
          render={<Link href="/booking" />}
          nativeButton={false}
        >
          Booking Sekarang
        </Button>
      </div>
    </div>
  );
}
