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

const DESKTOP_LINKS = [
  { href: "/galeri", label: "Galeri", prefetch: true },
  { href: "/cek-pesanan", label: "Cek Pesanan", prefetch: false },
] as const;

const MOBILE_LINKS = [
  { href: "/", label: "Beranda", prefetch: true },
  { href: "/galeri", label: "Galeri & Fasilitas", prefetch: true },
  { href: "/cek-pesanan", label: "Cek Pesanan", prefetch: false },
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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Lewati ke konten utama
      </a>

      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          href="/"
          className="min-w-0 truncate py-2 font-serif text-[1.375rem] leading-none font-semibold tracking-[-0.02em] text-foreground transition-opacity duration-150 hover:opacity-80 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {villaName}
        </Link>

        {/* Navigasi Desktop */}
        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-7 md:flex"
        >
          {DESKTOP_LINKS.map((item) => {
            const active = isActiveRoute(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.prefetch}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative py-1 text-sm transition-colors duration-150 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-1 after:h-px after:bg-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}

          <Button
            size="default"
            render={<Link href="/booking" />}
            nativeButton={false}
          >
            Booking Sekarang
          </Button>
        </nav>

        {/* Menu Drawer Mobile (<768px) */}
        <div className="flex items-center md:hidden">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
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
                <SheetTitle className="font-serif text-xl font-medium tracking-[-0.02em]">
                  {villaName}
                </SheetTitle>
                <SheetDescription>
                  Menu informasi dan pemesanan villa
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col justify-between gap-6 p-5">
                <nav
                  aria-label="Navigasi mobile"
                  className="flex flex-col gap-1"
                >
                  {MOBILE_LINKS.map((item) => {
                    const active = isActiveRoute(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={item.prefetch}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "rounded-md px-3 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active
                            ? "bg-secondary font-medium text-foreground"
                            : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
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
                    className="w-full"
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
                      className="w-full"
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
