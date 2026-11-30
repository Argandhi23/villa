"use client";

import { useLinkStatus } from "next/link";
import { cn } from "cn";
import { Spinner } from "@/components/ui/spinner";

interface NavLinkPendingIndicatorProps {
  className?: string;
}

/**
 * Indikator pending ringan berbasis `useLinkStatus()` (Next.js 16) yang wajib
 * dirender sebagai anak dari `<Link>`. Muncul hanya saat navigasi sedang menunggu server.
 */
export function NavLinkPendingIndicator({
  className,
}: NavLinkPendingIndicatorProps) {
  const { pending } = useLinkStatus();
  if (!pending) {
    return null;
  }

  return (
    <Spinner
      aria-label="Memuat halaman"
      className={cn("size-3.5 shrink-0 opacity-80", className)}
    />
  );
}
