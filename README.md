# Villa Pondok Rummi — Website & Sistem Manajemen Villa

Workspace ini berisi konfigurasi AI coding agent kelas profesional (*Single Source of Truth*) dan blueprint arsitektur untuk membangun website pemesanan pelanggan serta sistem informasi manajemen pengelola **Villa Pondok Rummi**.

## Ringkasan Produk & Tech Stack

- **Model Properti:** 1 unit villa utuh, disewa eksklusif per malam (*zero double-booking* di level PostgreSQL).
- **Bahasa:** Bahasa Indonesia penuh (`Rp`, locale `id-ID`, default WIB `Asia/Jakarta`).
- **Stack Aplikasi:** Next.js (Classic App Router, TypeScript strict), Tailwind CSS v4, shadcn/ui, Zod, Supabase (PostgreSQL + Auth + Storage + RLS + `pg_cron`), `exceljs`, deploy ke **Vercel + Supabase Cloud**.
- **Arah Visual:** *Warm Tropical Minimalist (Linen & Earth)* — editorial hospitality yang tenang, fokus fotografi, *anti-AI-slop*.

## Struktur Workspace Agent

```text
.
├── AGENTS.md                           # Konstitusi agent selalu aktif (< 8 KB)
├── docs/
│   ├── 01-prd.md                       # PRD lengkap (6 fitur Customer + 7 fitur Admin)
│   ├── 02-architecture.md              # Arsitektur Next.js App Router, Auth, Server Actions, Export
│   ├── 03-database-schema.md           # DDL PostgreSQL, GiST anti double-booking, RLS, RPC, Seed
│   ├── 04-design-system.md             # Design System Warm Tropical Minimalist & larangan AI slop
│   └── 05-implementation-roadmap.md    # Roadmap Phase 0–7 + template prompt siap pakai
└── .agents/
    └── skills/                         # Custom project skills + skill eksternal GitHub
        ├── villa-design-system/        # Penjaga visual Warm Tropical Minimalist & anti-AI-slop
        ├── villa-booking-domain/       # State machine, pricing, hold 24 jam, reschedule, WA
        ├── supabase-security-rls/      # Keamanan RLS, guest lookup aman, private Storage
        └── ...                         # Skill GitHub (impeccable, shadcn, next.js)
```

## Cara Mulai Membangun (Prompt Playbook)

1. Buka [docs/05-implementation-roadmap.md](docs/05-implementation-roadmap.md).
2. Jalankan tahap demi tahap mulai dari **Phase 0** hingga **Phase 7** menggunakan template prompt yang sudah disiapkan di setiap fase.
3. Agent otomatis membaca `AGENTS.md` di setiap sesi dan hanya memuat dokumen `docs/` serta `.agents/skills/` yang relevan dengan fase tersebut sehingga konteks tetap tajam dan hasilnya konsisten.
