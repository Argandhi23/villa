"use client";

import { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { fetchAdminManualBookingContextAction } from "@/features/booking/admin-actions";
import type { AdminBookingPricingContext } from "@/features/booking/admin-types";

const LazyAdminManualBookingDialog = dynamic(
  () =>
    import("@/features/booking/components/admin-manual-booking-dialog").then(
      (mod) => mod.AdminManualBookingDialog
    ),
  { ssr: false }
);

interface AdminManualBookingTriggerProps {
  initialContext: AdminBookingPricingContext | null;
  defaultOpen?: boolean;
}

export function AdminManualBookingTrigger({
  initialContext,
  defaultOpen = false,
}: AdminManualBookingTriggerProps) {
  const [context, setContext] = useState<AdminBookingPricingContext | null>(
    initialContext
  );
  const [openRequested, setOpenRequested] = useState(defaultOpen);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inflightRef = useRef<Promise<AdminBookingPricingContext | null> | null>(
    null
  );

  const warmContext = useCallback(() => {
    if (context) {
      return Promise.resolve(context);
    }
    if (inflightRef.current) {
      return inflightRef.current;
    }

    // Preload JS chunk + fetch server context secara paralel saat hover/focus/klik
    void import("@/features/booking/components/admin-manual-booking-dialog");

    const promise = fetchAdminManualBookingContextAction()
      .then((res) => {
        if (res.ok) {
          setContext(res.data);
          setLoadError(null);
          return res.data;
        }
        setLoadError(res.message);
        return null;
      })
      .catch(() => {
        setLoadError("Gagal memuat data referensi booking manual.");
        return null;
      })
      .finally(() => {
        inflightRef.current = null;
      });

    inflightRef.current = promise;
    return promise;
  }, [context]);

  async function handleClick() {
    if (context) {
      setOpenRequested(true);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    const loaded = await warmContext();
    setIsLoading(false);
    if (loaded) {
      setOpenRequested(true);
    }
  }

  if (context) {
    return (
      <LazyAdminManualBookingDialog
        context={context}
        defaultOpen={openRequested}
      />
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="default"
        data-testid="open-manual-booking-button"
        disabled={isLoading}
        onMouseEnter={() => {
          void warmContext();
        }}
        onFocus={() => {
          void warmContext();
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
            Booking Manual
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
