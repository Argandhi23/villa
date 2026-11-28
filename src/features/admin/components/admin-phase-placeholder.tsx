import Link from "next/link";
import { ArrowLeftIcon, ClockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AdminPhasePlaceholderProps {
  title: string;
  description: string;
  phaseNote?: string;
}

export function AdminPhasePlaceholder({
  title,
  description,
  phaseNote = "Modul ini dijadwalkan untuk diaktifkan pada Phase 6 implementasi.",
}: AdminPhasePlaceholderProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="type-micro">Panel Pengelola</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      <Card className="max-w-xl">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <ClockIcon
              strokeWidth={1.5}
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>Dalam Tahap Pengembangan Berikutnya</span>
          </CardTitle>
          <CardDescription>{phaseNote}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            variant="default"
            render={<Link href="/admin" />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" strokeWidth={1.5} />
            Kembali ke Dashboard
          </Button>
          <Button
            variant="outline"
            render={<Link href="/admin/pemesanan" />}
            nativeButton={false}
          >
            Buka Manajemen Pemesanan
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
