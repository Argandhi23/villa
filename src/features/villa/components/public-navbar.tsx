"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import {
  ArrowRightIcon,
  MenuIcon,
  MessageCircleIcon,
} from "lucide-react";
import { NavLinkPendingIndicator } from "@/components/shared/nav-link-pending";
import {
  VillaBrandLockup,
  VillaLogoMark,
} from "@/components/shared/villa-logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface PublicNavbarProps {
  villaName: string;
  whatsappUrl: string | null;
}

const NAV_LINKS = [
  { href: "/", label: "Beranda", prefetch: true },
  { href: "/galeri", label: "Galeri", prefetch: true },
  { href: "/booking", label: "Kalender", prefetch: true },
  { href: "/cek-pesanan", label: "Cek Pesanan", prefetch: true },
] as const;

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicNavbar({ villaName, whatsappUrl }: PublicNavbarProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-50 focus:rounded-full focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Lewati ke konten utama
      </a>

      <div className="mx-auto flex h-[72px] w-full max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
        {/* Kiri: Emblem Logo + Pill Navbar (Desktop) */}
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label={`Beranda ${villaName}`}
            className="inline-flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <VillaLogoMark
              variant="badge"
              className="size-10 hover:border-primary/40"
            />
            <span className="truncate font-sans text-lg font-bold tracking-[-0.025em] text-foreground md:hidden lg:inline">
              {villaName}
            </span>
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden shrink-0 items-center gap-1 rounded-full border border-border bg-card p-1 shadow-xs md:flex"
          >
            {NAV_LINKS.map((item) => {
              const active = isActiveRoute(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={item.prefetch}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:px-4",
                    active
                      ? "bg-secondary font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                  )}
                >
                  <span>{item.label}</span>
                  <NavLinkPendingIndicator className="size-3" />
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Kanan: Aksi Pill Desktop (tombol Admin WA tampil di >= lg agar tablet 768px tetap lega & bebas tabrakan) */}
        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          {whatsappUrl ? (
            <Button
              variant="outline"
              size="default"
              className="hidden whitespace-nowrap rounded-full bg-card px-4 lg:inline-flex"
              render={
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
              nativeButton={false}
            >
              <MessageCircleIcon data-icon="inline-start" strokeWidth={1.5} />
              Admin {villaName}
            </Button>
          ) : null}

          <Button
            size="default"
            className="whitespace-nowrap rounded-full px-4 lg:px-5"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            Booking Sekarang
          </Button>
        </div>

        {/* Menu Drawer Mobile (<768px) */}
        <div className="flex items-center gap-2 md:hidden">
          <Button
            size="sm"
            className="rounded-full px-3.5"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            Booking
          </Button>

          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="rounded-full bg-card"
                  aria-label="Buka menu navigasi"
                />
              }
            >
              <MenuIcon strokeWidth={1.5} />
            </SheetTrigger>

            <SheetContent
              side="right"
              className="w-[82vw] max-w-xs gap-0 bg-background p-0"
            >
              <SheetHeader className="border-b border-border px-5 py-4 text-left">
                <SheetTitle className="sr-only">{villaName}</SheetTitle>
                <VillaBrandLockup
                  name={villaName}
                  size="sm"
                  markVariant="badge"
                />
                <SheetDescription className="mt-1">
                  Menu informasi dan pemesanan villa
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col justify-between gap-6 p-5">
                <nav
                  aria-label="Navigasi mobile"
                  className="flex flex-col gap-1.5"
                >
                  {NAV_LINKS.map((item) => {
                    const active = isActiveRoute(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={item.prefetch}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "rounded-xl px-3.5 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active
                            ? "bg-secondary font-semibold text-foreground"
                            : "font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>

                <div className="flex flex-col gap-3">
                  <Separator />

                  <Button
                    size="lg"
                    className="w-full rounded-full"
                    render={
                      <Link
                        href="/booking"
                        onClick={() => setMobileMenuOpen(false)}
                      />
                    }
                    nativeButton={false}
                  >
                    Booking Sekarang
                    <ArrowRightIcon data-icon="inline-end" strokeWidth={1.5} />
                  </Button>

                  {whatsappUrl ? (
                    <Button
                      variant="outline"
                      size="default"
                      className="w-full rounded-full"
                      render={
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setMobileMenuOpen(false)}
                        />
                      }
                      nativeButton={false}
                    >
                      <MessageCircleIcon
                        data-icon="inline-start"
                        strokeWidth={1.5}
                      />
                      Tanya via WhatsApp
                    </Button>
                  ) : null}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
