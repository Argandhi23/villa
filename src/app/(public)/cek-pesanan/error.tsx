"use client";

import Link from "next/link";
import { AlertCircleIcon, RefreshCwIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function CekPesananError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-5 py-16 sm:px-8">
      <Alert variant="destructive">
        <AlertCircleIcon strokeWidth={1.5} />
        <AlertTitle>Halaman Cek Pesanan Tidak Dapat Dimuat</AlertTitle>
        <AlertDescription>
          Terjadi kendala sementara saat memuat halaman Cek Status Pesanan
          Villa. Silakan muat ulang halaman beberapa saat lagi.
        </AlertDescription>
      </Alert>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" className="rounded-full" onClick={reset}>
          <RefreshCwIcon data-icon="inline-start" strokeWidth={1.5} />
          Coba Muat Ulang
        </Button>
        <Button
          variant="outline"
          className="rounded-full"
          render={<Link href="/" />}
          nativeButton={false}
        >
          Kembali ke Beranda
        </Button>
      </div>
    </main>
  );
}
