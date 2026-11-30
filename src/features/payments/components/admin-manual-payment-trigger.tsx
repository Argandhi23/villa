"use client";

import { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { fetchAdminPaymentBookingOptionsAction } from "@/features/payments/admin-actions";
import type { AdminBookingPickerOption } from "@/features/payments/admin-types";

const LazyAdminManualPaymentDialog = dynamic(
  () =>
    import("@/features/payments/components/admin-manual-payment-dialog").then(
      (mod) => mod.AdminManualPaymentDialog
    ),
  { ssr: false }
);

interface AdminManualPaymentTriggerProps {
  todayIso: string;
}

export function AdminManualPaymentTrigger({
  todayIso,
}: AdminManualPaymentTriggerProps) {
  const [options, setOptions] = useState<AdminBookingPickerOption[] | null>(
    null
  );
  const [openRequested, setOpenRequested] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inflightRef = useRef<Promise<AdminBookingPickerOption[] | null> | null>(
    null
  );

  const warmOptions = useCallback(() => {
    if (options) {
      return Promise.resolve(options);
    }
    if (inflightRef.current) {
      return inflightRef.current;
    }

    // Preload JS chunk + fetch booking picker secara paralel saat hover/focus/klik
    void import("@/features/payments/components/admin-manual-payment-dialog");

    const promise = fetchAdminPaymentBookingOptionsAction()
      .then((res) => {
        if (res.ok) {
          setOptions(res.data);
          setLoadError(null);
          return res.data;
        }
        setLoadError(res.message);
        return null;
      })
      .catch(() => {
        setLoadError("Gagal memuat daftar pemesanan.");
        return null;
      })
      .finally(() => {
        inflightRef.current = null;
      });

    inflightRef.current = promise;
    return promise;
  }, [options]);

  async function handleClick() {
    if (options) {
      setOpenRequested(true);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    const loaded = await warmOptions();
    setIsLoading(false);
    if (loaded) {
      setOpenRequested(true);
    }
  }

  if (options) {
    return (
      <LazyAdminManualPaymentDialog
        bookingOptions={options}
        todayIso={todayIso}
        defaultOpen={openRequested}
      />
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="default"
        data-testid="open-manual-payment-dialog"
        disabled={isLoading}
        onMouseEnter={() => {
          void warmOptions();
        }}
        onFocus={() => {
          void warmOptions();
        }}
        onClick={() => {
          void handleClick();
        }}
      >
        {isLoading ? (
          <>
            <Spinner data-icon="inline-start" />
            Memuat...
          </>
        ) : (
          <>
            <PlusIcon data-icon="inline-start" strokeWidth={1.5} />
            Catat Pembayaran Manual
          </>
        )}
      </Button>
      {loadError ? (
        <p role="alert" className="text-xs text-status-danger-foreground">
          {loadError}
        </p>
      ) : null}
    </div>
  );
}
