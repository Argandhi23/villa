"use client";

import { useEffect, useState } from "react";
import { ClockIcon } from "lucide-react";
import { formatDateTimeWib } from "@/lib/format";

interface HoldCountdownProps {
  holdExpiresAt: string;
  /** Timestamp server/DB saat data dibuat agar sisa waktu kebal terhadap perbedaan jam perangkat klien. */
  serverNow?: string;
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
  serverNow,
  timeZone = "Asia/Jakarta",
}: HoldCountdownProps) {
  const targetMs = new Date(holdExpiresAt).getTime();
  const parsedServerNowMs = serverNow ? new Date(serverNow).getTime() : NaN;
  const hasValidServerAnchor =
    !Number.isNaN(targetMs) && !Number.isNaN(parsedServerNowMs);

  const [remainingMs, setRemainingMs] = useState<number | null>(() => {
    if (hasValidServerAnchor) {
      return Math.max(0, targetMs - parsedServerNowMs);
    }
    return null;
  });

  useEffect(() => {
    if (Number.isNaN(targetMs)) {
      return;
    }

    const baseRemainingMs = hasValidServerAnchor
      ? Math.max(0, targetMs - parsedServerNowMs)
      : Math.max(0, targetMs - Date.now());
    const anchorPerfMs = performance.now();

    const update = () => {
      const elapsedMs = performance.now() - anchorPerfMs;
      setRemainingMs(Math.max(0, Math.round(baseRemainingMs - elapsedMs)));
    };

    const intervalId = setInterval(update, 1000);
    if (!hasValidServerAnchor) {
      // Jadwalkan pembaruan segera tanpa setState sinkron di body effect
      const rafId = requestAnimationFrame(update);
      return () => {
        cancelAnimationFrame(rafId);
        clearInterval(intervalId);
      };
    }

    return () => clearInterval(intervalId);
  }, [hasValidServerAnchor, parsedServerNowMs, targetMs]);

  const deadlineText = formatDateTimeWib(holdExpiresAt, timeZone);
  const isExpired = remainingMs !== null && remainingMs <= 0;

  return (
    <div
      role="timer"
      aria-live="off"
      data-testid="hold-countdown"
      className="flex flex-col gap-1.5 rounded-lg border border-status-pending-border bg-status-pending px-4 py-3.5 text-status-pending-foreground"
    >
      <div className="flex items-center gap-2 text-xs font-medium tracking-wide uppercase">
        <ClockIcon strokeWidth={1.5} className="size-4 shrink-0" />
        <span>Batas Waktu Pembayaran DP</span>
      </div>

      {isExpired ? (
        <p role="status" aria-live="polite" className="text-sm font-semibold">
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
