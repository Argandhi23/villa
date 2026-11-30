import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PublicSubpageHeaderProps {
  title: string;
  description: ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  metaPills?: readonly string[];
  align?: "left" | "center";
}

/**
 * Header halaman turunan publik dengan motif garis tropis tipis khas Vilarian
 * dalam palet Linen & Earth serta tombol navigasi berbentuk pill.
 */
export function PublicSubpageHeader({
  title,
  description,
  backHref = "/",
  backLabel = "Kembali ke Beranda",
  actions,
  metaPills,
  align = "center",
}: PublicSubpageHeaderProps) {
  const isCentered = align === "center";

  return (
    <section className="bg-villa-pattern relative border-b border-border">
      {/* Lapisan linen tipis di tengah agar kontras teks tetap tinggi (AAA) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/55 via-background/80 to-background/95"
      />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 sm:px-8 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full bg-card/95"
            render={<Link href={backHref} />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" strokeWidth={1.5} />
            {backLabel}
          </Button>

          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
          ) : null}
        </div>

        <div
          className={
            isCentered
              ? "mx-auto flex max-w-2xl flex-col items-center gap-3 text-center"
              : "flex max-w-2xl flex-col items-start gap-3 text-left"
          }
        >
          <h1 className="type-hero text-foreground">{title}</h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            {description}
          </p>

          {metaPills && metaPills.length > 0 ? (
            <ul
              className={
                isCentered
                  ? "mt-1 flex flex-wrap items-center justify-center gap-2"
                  : "mt-1 flex flex-wrap items-center gap-2"
              }
            >
              {metaPills.map((pill) => (
                <li
                  key={pill}
                  className="rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-foreground tabular-nums"
                >
                  {pill}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
