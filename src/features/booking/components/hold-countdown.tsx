"use client";

import { useEffect, useState } from "react";
import { ClockIcon } from "lucide-react";
import { formatDateTimeWib } from "@/lib/format";

interface HoldCountdownProps {
  holdExpiresAt: string;
  timeZone?: string;
}

function formatRemainingDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${String(hours).padStart(2, "0")} jam ${String(minutes).padStart(2, "0")} menit ${String(seconds).padStart(2, "0")} detik`;
}

export function HoldCountdown({
  holdExpiresAt,
  timeZone = "Asia/Jakarta",
}: HoldCountdownProps) {
  const targetMs = new Date(holdExpiresAt).getTime();
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    if (Number.isNaN(targetMs)) {
      return;
    }

    const update = () => {
      setRemainingMs(Math.max(0, targetMs - Date.now()));
    };

    update();
    const intervalId = setInterval(update, 1000);
    return () => clearInterval(intervalId);
  }, [targetMs]);

  const deadlineText = formatDateTimeWib(holdExpiresAt, timeZone);
  const isExpired = remainingMs !== null && remainingMs <= 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-1.5 rounded-lg border border-status-pending-border bg-status-pending px-4 py-3.5 text-status-pending-foreground"
    >
      <div className="flex items-center gap-2 text-xs font-medium tracking-wide uppercase">
        <ClockIcon strokeWidth={1.5} className="size-4 shrink-0" />
        <span>Batas Waktu Pembayaran DP</span>
      </div>

      {isExpired ? (
        <p className="text-sm font-semibold">
          Batas waktu penahanan jadwal telah berakhir. Silakan periksa status
          pesanan atau ajukan pemesanan kembali.
        </p>
      ) : (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-lg font-semibold tracking-tight tabular-nums">
            {remainingMs === null
              ? "Menghitung sisa waktu..."
              : formatRemainingDuration(remainingMs)}
          </p>
          <p className="text-xs tabular-nums opacity-90">
            Berlaku hingga <strong className="font-semibold">{deadlineText}</strong>
          </p>
        </div>
      )}
    </div>
  );
}
