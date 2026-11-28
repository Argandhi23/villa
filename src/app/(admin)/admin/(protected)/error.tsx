"use client";

import { AlertCircleIcon, RotateCcwIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-4 py-8">
      <Alert variant="destructive" className="max-w-xl">
        <AlertCircleIcon strokeWidth={1.5} />
        <AlertTitle>Gagal Memuat Data Panel Pengelola</AlertTitle>
        <AlertDescription>
          Terjadi kendala saat mengambil data terbaru dari server. Silakan muat
          ulang halaman atau coba kembali beberapa saat lagi.
        </AlertDescription>
      </Alert>

      <Button type="button" variant="outline" onClick={reset}>
        <RotateCcwIcon data-icon="inline-start" strokeWidth={1.5} />
        Coba Muat Ulang
      </Button>
    </div>
  );
}
