import Link from "next/link";
import { ArrowLeftIcon, CalendarIcon } from "lucide-react";
import { VillaBrandLockup } from "@/components/shared/villa-logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="bg-villa-pattern flex min-h-screen flex-col items-center justify-center px-5 py-16 text-foreground">
      <div className="flex w-full max-w-lg flex-col items-start gap-6 rounded-2xl border border-border bg-card p-7 sm:p-10">
        <VillaBrandLockup
          name="Villa Pondok Rumi"
          size="sm"
          markVariant="badge"
        />
        <div className="flex flex-col gap-2.5">
          <h1 className="type-section text-foreground">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Tautan yang Anda buka tidak tersedia (404) atau telah dipindahkan di
            website Villa Pondok Rumi. Silakan kembali ke beranda atau cek
            kalender ketersediaan kamar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="default"
            className="rounded-full"
            render={<Link href="/" />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" strokeWidth={1.5} />
            Kembali ke Beranda
          </Button>
          <Button
            variant="outline"
            size="default"
            className="rounded-full"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            <CalendarIcon data-icon="inline-start" strokeWidth={1.5} />
            Cek Ketersediaan
          </Button>
        </div>
      </div>
    </main>
  );
}
