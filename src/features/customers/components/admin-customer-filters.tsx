"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcwIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

interface AdminCustomerFiltersProps {
  initialQ: string;
}

export function AdminCustomerFilters({ initialQ }: AdminCustomerFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState(initialQ);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = q.trim();
    const params = new URLSearchParams();
    if (trimmed) {
      params.set("q", trimmed);
    }
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/admin/pelanggan?${qs}` : "/admin/pelanggan");
    });
  }

  function handleReset() {
    setQ("");
    startTransition(() => {
      router.push("/admin/pelanggan");
    });
  }

  return (
    <div
      className="rounded-lg border border-border bg-card p-4"
      aria-busy={isPending || undefined}
    >
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex flex-1 flex-col gap-1">
          <label
            htmlFor="admin-customer-search"
            className="text-xs font-medium text-muted-foreground"
          >
            Cari Nama Pelanggan, Nomor WhatsApp, atau Email
          </label>
          <div className="relative">
            <SearchIcon
              strokeWidth={1.5}
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="admin-customer-search"
              type="search"
              placeholder="Contoh: Budi Santoso, 0812..., atau 62812..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
              data-testid="admin-customer-search-input"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="submit"
            variant="default"
            disabled={isPending}
            className="flex-1 sm:flex-none"
            data-testid="admin-customer-search-submit"
          >
            {isPending ? <Spinner data-icon="inline-start" /> : null}
            {isPending ? "Mencari..." : "Cari Pelanggan"}
          </Button>
          {initialQ ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              aria-label="Reset pencarian pelanggan"
            >
              <RotateCcwIcon data-icon="inline-start" strokeWidth={1.5} />
              Reset
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
