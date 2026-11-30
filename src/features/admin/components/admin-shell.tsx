"use client";

import { useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import {
  CalendarCheck2Icon,
  CalendarRangeIcon,
  ExternalLinkIcon,
  FileSpreadsheetIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  UsersIcon,
  WalletCardsIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { NavLinkPendingIndicator } from "@/components/shared/nav-link-pending";
import { VillaLogoMark } from "@/components/shared/villa-logo";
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
import { logoutAdminAction } from "@/features/admin/auth-actions";

interface AdminNavItem {
  label: string;
  href: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  exact?: boolean;
  showPendingBadge?: boolean;
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: LayoutDashboardIcon,
    exact: true,
  },
  {
    label: "Pemesanan",
    href: "/admin/pemesanan",
    icon: CalendarCheck2Icon,
  },
  {
    label: "Jadwal Villa",
    href: "/admin/jadwal",
    icon: CalendarRangeIcon,
  },
  {
    label: "Pelanggan",
    href: "/admin/pelanggan",
    icon: UsersIcon,
  },
  {
    label: "Pembayaran",
    href: "/admin/pembayaran",
    icon: WalletCardsIcon,
    showPendingBadge: true,
  },
  {
    label: "Laporan",
    href: "/admin/laporan",
    icon: FileSpreadsheetIcon,
  },
  {
    label: "Pengaturan",
    href: "/admin/pengaturan",
    icon: SettingsIcon,
  },
];

function isNavItemActive(pathname: string, item: AdminNavItem): boolean {
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (parts.length === 0) {
    return "AD";
  }
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function getMobileHeaderTitle(pathname: string): string {
  const matched = ADMIN_NAV_ITEMS.find((item) =>
    isNavItemActive(pathname, item)
  );
  return matched?.label ?? "Panel Pengelola";
}

interface AdminNavContentProps {
  pathname: string;
  adminName: string;
  adminEmail: string | null;
  pendingProofCount: number;
  onNavigate?: () => void;
}

function AdminNavContent({
  pathname,
  adminName,
  adminEmail,
  pendingProofCount,
  onNavigate,
}: AdminNavContentProps) {
  const [warmedHrefs, setWarmedHrefs] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  function warmNavRoute(href: string) {
    setWarmedHrefs((prev) => {
      if (prev.has(href)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(href);
      return next;
    });
  }

  return (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4">
      <nav aria-label="Navigasi Panel Pengelola" className="flex flex-col gap-1">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item);
          const showBadge = item.showPendingBadge && pendingProofCount > 0;
          const shouldFullPrefetch = !active && warmedHrefs.has(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={shouldFullPrefetch ? true : null}
              onMouseEnter={() => {
                if (!active) warmNavRoute(item.href);
              }}
              onFocus={() => {
                if (!active) warmNavRoute(item.href);
              }}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2.5 rounded-md px-3 py-2 text-sm transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary font-medium text-primary-foreground"
                  : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  strokeWidth={1.5}
                  className={cn(
                    "size-[18px] shrink-0",
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground"
                  )}
                />
                <span className="truncate">{item.label}</span>
              </span>

              <span className="flex shrink-0 items-center gap-1.5">
                <NavLinkPendingIndicator />
                {showBadge ? (
                  <Badge
                    variant={active ? "secondary" : "pending"}
                    className="h-5 px-1.5 text-[0.6875rem] tabular-nums"
                  >
                    {pendingProofCount}
                  </Badge>
                ) : null}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 flex flex-col gap-3 pt-2">
        <Separator className="bg-sidebar-border" />

        <div className="flex items-center gap-2.5 px-2 py-1">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-xs font-semibold text-primary"
          >
            {getInitials(adminName)}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-semibold text-foreground">
              {adminName}
            </span>
            {adminEmail ? (
              <span className="truncate text-xs text-muted-foreground">
                {adminEmail}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-sidebar-foreground/85 transition-colors duration-150 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ExternalLinkIcon
              strokeWidth={1.5}
              className="size-[18px] shrink-0 text-muted-foreground"
            />
            <span>Lihat Website</span>
          </Link>

          <form action={logoutAdminAction}>
            <button
              type="submit"
              data-testid="admin-logout-button"
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-status-danger-foreground transition-colors duration-150 hover:bg-status-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOutIcon strokeWidth={1.5} className="size-[18px] shrink-0" />
              <span>Keluar</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

interface AdminShellProps {
  villaName: string;
  admin: {
    fullName: string;
    email: string | null;
  };
  pendingProofCount: number;
  children: React.ReactNode;
}

export function AdminShell({
  villaName,
  admin,
  pendingProofCount,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileTitle = getMobileHeaderTitle(pathname);

  return (
    <div className="flex min-h-screen w-full flex-col bg-background lg:flex-row">
      {/* Sidebar Desktop (240px — Warm Sand) */}
      <aside
        data-print-hidden="true"
        data-testid="admin-desktop-sidebar"
        className="print-hidden hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-screen"
      >
        <div className="flex items-center gap-2.5 border-b border-sidebar-border px-4 py-3.5">
          <Link
            href="/admin"
            className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <VillaLogoMark variant="solid" className="size-8" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-base leading-tight font-bold tracking-tight text-foreground">
                {villaName}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                Panel Pengelola
              </span>
            </span>
          </Link>
        </div>

        <AdminNavContent
          pathname={pathname}
          adminName={admin.fullName}
          adminEmail={admin.email}
          pendingProofCount={pendingProofCount}
        />
      </aside>

      {/* Topbar Mobile (<1024px) */}
      <header
        data-print-hidden="true"
        data-testid="admin-mobile-header"
        className="print-hidden sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-card px-4 lg:hidden"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Buka menu navigasi pengelola"
                  data-testid="admin-mobile-menu-trigger"
                />
              }
            >
              <MenuIcon strokeWidth={1.5} />
            </SheetTrigger>

            <SheetContent
              side="left"
              className="w-72 gap-0 bg-sidebar p-0 text-sidebar-foreground"
            >
              <SheetHeader className="border-b border-sidebar-border px-5 py-4 text-left">
                <div className="flex items-center gap-2.5">
                  <VillaLogoMark variant="solid" className="size-8" />
                  <div className="min-w-0">
                    <SheetTitle className="truncate font-bold">
                      {villaName}
                    </SheetTitle>
                    <SheetDescription>Panel Pengelola Villa</SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <AdminNavContent
                pathname={pathname}
                adminName={admin.fullName}
                adminEmail={admin.email}
                pendingProofCount={pendingProofCount}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </SheetContent>
          </Sheet>

          <div className="flex min-w-0 items-center gap-2">
            <VillaLogoMark variant="solid" className="size-7 shrink-0" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-foreground">
                {mobileTitle}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {villaName}
              </span>
            </div>
          </div>
        </div>

        {pendingProofCount > 0 ? (
          <Link
            href="/admin#antrean-verifikasi"
            className="shrink-0"
            aria-label={`${pendingProofCount} bukti transfer menunggu verifikasi`}
          >
            <Badge variant="pending" className="tabular-nums">
              {pendingProofCount} bukti baru
            </Badge>
          </Link>
        ) : null}
      </header>

      {/* Area Konten Utama */}
      <main className="min-w-0 flex-1 bg-background">
        <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
