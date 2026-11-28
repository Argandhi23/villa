"use client";

import { cn } from "cn";
import { CheckIcon, CircleDotIcon, XCircleIcon } from "lucide-react";
import type { BookingStatus } from "@/types/action";

interface OrderProgressTimelineProps {
  status: BookingStatus;
  hasAnyProofUploaded: boolean;
}

interface TimelineStep {
  key: string;
  label: string;
  description: string;
  state: "completed" | "current" | "upcoming" | "stopped";
}

function buildTimelineSteps(
  status: BookingStatus,
  hasAnyProofUploaded: boolean
): TimelineStep[] {
  const isClosed = status === "cancelled" || status === "expired";

  if (isClosed) {
    return [
      {
        key: "created",
        label: "Pesanan Dibuat",
        description: "Kode booking diterbitkan",
        state: "completed",
      },
      {
        key: "proof",
        label: "Bukti Diunggah",
        description: hasAnyProofUploaded
          ? "Bukti pernah dikirim"
          : "Belum ada bukti",
        state: hasAnyProofUploaded ? "completed" : "stopped",
      },
      {
        key: "confirmed",
        label: "Dikonfirmasi",
        description:
          status === "cancelled" ? "Pesanan dibatalkan" : "Batas bayar lewat",
        state: "stopped",
      },
      {
        key: "completed",
        label: "Selesai",
        description: "Tidak dilanjutkan",
        state: "upcoming",
      },
    ];
  }

  const stageIndex =
    status === "awaiting_payment"
      ? 1
      : status === "awaiting_confirmation"
        ? 2
        : status === "confirmed"
          ? 3
          : 4;

  return [
    {
      key: "created",
      label: "Pesanan Dibuat",
      description: "Jadwal terkunci sementara",
      state: "completed",
    },
    {
      key: "proof",
      label: "Bukti Diunggah",
      description:
        stageIndex >= 2
          ? "Bukti diterima sistem"
          : "Unggah bukti transfer DP",
      state:
        stageIndex >= 2
          ? "completed"
          : stageIndex === 1
            ? "current"
            : "upcoming",
    },
    {
      key: "confirmed",
      label: "Dikonfirmasi",
      description:
        stageIndex >= 3
          ? "Pembayaran terverifikasi"
          : stageIndex === 2
            ? "Menunggu cek pengelola"
            : "Setelah DP diverifikasi",
      state:
        stageIndex >= 3
          ? "completed"
          : stageIndex === 2
            ? "current"
            : "upcoming",
    },
    {
      key: "completed",
      label: "Selesai",
      description:
        stageIndex >= 4
          ? "Masa menginap selesai"
          : stageIndex === 3
            ? "Siap menyambut Anda"
            : "Setelah check-out",
      state:
        stageIndex >= 4
          ? "completed"
          : stageIndex === 3
            ? "current"
            : "upcoming",
    },
  ];
}

export function OrderProgressTimeline({
  status,
  hasAnyProofUploaded,
}: OrderProgressTimelineProps) {
  const steps = buildTimelineSteps(status, hasAnyProofUploaded);

  return (
    <nav aria-label="Tahapan status pemesanan">
      <ol
        data-testid="order-progress-timeline"
        className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:gap-4"
      >
        {steps.map((step, index) => {
          const isCompleted = step.state === "completed";
          const isCurrent = step.state === "current";
          const isStopped = step.state === "stopped";

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "relative flex items-start gap-3 rounded-md border px-3.5 py-3 sm:flex-col sm:gap-2",
                isCompleted &&
                  "border-status-confirmed-border bg-status-confirmed/55",
                isCurrent && "border-primary/40 bg-card",
                isStopped &&
                  "border-status-danger-border/70 bg-status-danger/40",
                step.state === "upcoming" &&
                  "border-border bg-secondary/35 opacity-75"
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                    isCompleted && "bg-primary text-primary-foreground",
                    isCurrent &&
                      "border border-primary bg-primary/10 text-primary",
                    isStopped &&
                      "bg-status-danger text-status-danger-foreground",
                    step.state === "upcoming" &&
                      "border border-border bg-card text-muted-foreground"
                  )}
                >
                  {isCompleted ? (
                    <CheckIcon strokeWidth={1.75} className="size-3.5" />
                  ) : isCurrent ? (
                    <CircleDotIcon strokeWidth={1.75} className="size-3.5" />
                  ) : isStopped ? (
                    <XCircleIcon strokeWidth={1.75} className="size-3.5" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="text-[0.6875rem] font-medium tracking-[0.06em] text-muted-foreground uppercase sm:inline">
                  Tahap {index + 1}
                </span>
              </div>

              <div className="flex min-w-0 flex-col gap-0.5">
                <span
                  className={cn(
                    "text-sm font-semibold",
                    isStopped
                      ? "text-status-danger-foreground"
                      : isCompleted || isCurrent
                        ? "text-foreground"
                        : "text-muted-foreground"
                  )}
                >
                  {step.label}
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground">
                  {step.description}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
