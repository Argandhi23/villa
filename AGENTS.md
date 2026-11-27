# AGENTS.md — Villa Pondok Rummi

Konstitusi kerja untuk AI coding agent di workspace **Villa Pondok Rummi** (website pemesanan pelanggan + sistem informasi manajemen pengelola untuk 1 unit villa utuh eksklusif).

## 1. Tech Stack & Architectural Contract

- **Framework:** Next.js (Classic App Router, TypeScript `strict: true`).
  - Gunakan `revalidateTag` / `revalidatePath` untuk konten publik (`villa-settings`, `villa-facilities`, `villa-gallery`) dan dynamic Server Components dengan `@supabase/ssr` untuk `/admin/*` & `/cek-pesanan`.
  - **Jangan aktifkan `cacheComponents: true`** (kontrak proyek menggunakan Classic App Router agar integrasi cookie `@supabase/ssr` konsisten dan sederhana).
- **UI & Styling:** Tailwind CSS v4 + `shadcn/ui` yang dikustomisasi penuh ke tema **Warm Tropical Minimalist (Linen & Earth)** + `lucide-react` (stroke `1.5`).
- **Validation & Data:** `zod` untuk semua input form/Server Action; **Supabase** (PostgreSQL + `btree_gist` + `pg_cron` + Auth + Storage + RLS); `exceljs` untuk ekspor `.xlsx`.
- **Deployment:** Vercel + Supabase Cloud.
- **Bahasa & Lokalisasi:** **100% Bahasa Indonesia** pada seluruh copy UI, label form, pesan error, template WhatsApp, dan seed data (`Rp`, locale `id-ID`, default timezone `Asia/Jakarta`). Identifier kode, nama tabel/kolom SQL, dan tipe TypeScript dalam bahasa Inggris bersih.

## 2. Single Source of Truth (`docs/`)

Jangan menebak spesifikasi. Sebelum mengerjakan fitur, baca **hanya** dokumen yang relevan dengan tugas aktif:

| Dokumen | Kapan Wajib Dibaca |
| :--- | :--- |
| `docs/01-prd.md` | Fitur Customer (6 modul), Admin (7 modul), state machine booking, aturan diskon/reschedule, template WA, acceptance criteria. |
| `docs/02-architecture.md` | Struktur folder Next.js, Server Actions, pemisahan Supabase client, Admin auth guard, caching tags, upload bukti, ekspor PDF/Excel. |
| `docs/03-database-schema.md` | DDL 10 tabel, GiST anti double-booking, RPC atomik, RLS policies, Storage buckets, `pg_cron`, seed data awal. |
| `docs/04-design-system.md` | Token warna (hex/OKLCH), pasangan tipografi, wireframe halaman Customer & Admin, aturan `@media print`, daftar larangan AI slop. |
| `docs/05-implementation-roadmap.md` | Urutan fase implementasi (Phase 0–7), gerbang verifikasi, dan template prompt eksekusi. |

## 3. Mandatory Skill Routing

Aktifkan skill yang sesuai **sebelum** menulis kode atau migrasi:

- **UI, Layout, Komponen, Styling:** `villa-design-system` + `shadcn` + skill `impeccable` (`frontend-design` / `polish` / `audit` / `critique`).
- **Logika Booking, Harga, Hold 24 Jam, Pembayaran, Reschedule, Laporan, WA:** `villa-booking-domain`.
- **SQL, Migrasi, RLS, Auth, Storage, RPC Supabase:** `supabase-security-rls` + `supabase` + `supabase-postgres-best-practices`.
- **Performa React/Next.js & Bundle:** `react-best-practices` + skill `vercel/next.js` yang terpasang (`next-dev-loop` / `next-bundle-optimizer`).
- **API Library Terbaru (Next.js / Tailwind v4 / shadcn / Supabase / Zod):** gunakan MCP `context7` (`resolve-library-id` -> `query-docs`) daripada menebak dari memori.
- **Sebelum Mengklaim Selesai:** jalankan disiplin `verification-before-completion` (bukti command segar: typecheck, lint, build, test, atau cek browser/SQL).

## 4. Non-Negotiable Security & Domain Invariants

1. **Zero Public PII Exposure:** Tabel `bookings`, `customers`, `payments`, `admin_users`, dan `rate_limit_events` **tidak boleh** memiliki policy `SELECT`/`INSERT`/`UPDATE`/`DELETE` untuk role `anon`. Akses publik untuk kalender ketersediaan hanya melalui RPC aman `get_public_availability(p_from, p_to)` (mengembalikan tanggal/status tanpa nama/WA tamu).
2. **Guest Lookup & Proof Upload Aman:** `/cek-pesanan` dan unggah bukti transfer selalu melalui Next.js Server Action menggunakan server-only client (`src/lib/supabase/admin.ts` dengan `import "server-only"`) yang memverifikasi pasangan `(booking_code, normalized_whatsapp)` + rate limit berbasis Postgres (`rate_limit_events`) + error seragam anti-enumerasi.
3. **Private Proof Storage:** Bukti transfer disimpan di bucket privat `payment-proofs` (maks 5 MB; `image/jpeg`, `image/png`, `image/webp`, `application/pdf`; maks 5 file/booking) dan hanya ditampilkan lewat **Signed URL** berdurasi singkat (5–15 menit). Bucket `villa-gallery` publik hanya untuk foto villa (tulis khusus Admin).
4. **Modern Supabase RLS Only:** Wajib RLS aktif di semua tabel `public`. Gunakan `TO authenticated` + `private.is_admin()` (`SECURITY DEFINER` di schema non-exposed `private`, `SET search_path = ''`). **Dilarang keras:** `auth.role()`, klaim `user_metadata` untuk otorisasi, `TO authenticated` tanpa cek `is_admin()`, atau policy `UPDATE` tanpa `SELECT` + `USING` + `WITH CHECK`.
5. **Admin Auth Strict:** Verifikasi sesi di server memakai `supabase.auth.getUser()` / `getClaims()` (jangan pernah percaya `getSession()` saja) + cek keanggotaan `admin_users`. Nonaktifkan signup publik.
6. **Zero Double-Booking & Atomic Financial Math:** Pembuatan booking, reschedule, verifikasi pembayaran, dan penolakan bukti wajib melalui RPC Postgres atomik (`create_guest_booking`, `create_admin_booking`, `reschedule_booking`, `verify_payment`, `reject_payment`) dengan `pg_advisory_xact_lock`, lazy expiry `expire_stale_holds()`, dan constraint GiST `[check_in, check_out)`.

## 5. Non-Negotiable UI/UX & Anti-AI-Slop Rules

- **Palet Linen & Earth:** Canvas `#FAF8F4`, Sand `#F2EDE4`, Card `#FFFFFF`, Hairline `#E5DDD0`, Ink `#1F1D1A`, Muted `#635D54`, Primary Deep Olive `#3A4D39` (hover `#2C3B2B`), Warm Terracotta `#A05A3C` (aksen hemat).
- **Tipografi:** Serif editorial (`Cormorant Garamond` / `Instrument Serif`) hanya untuk judul display sisi Customer; `Plus Jakarta Sans` untuk seluruh teks UI, formulir, dan panel Admin. Wajib `tabular-nums` pada setiap angka Rupiah, KPI, dan tanggal tabel.
- **Dilarang Keras (AI Slop):** Gradien ungu/indigo/neon, kartu glassmorphism berlebihan, dekorasi blob mengambang, bayangan drop-shadow berat (`shadow-xl`/`2xl`), badge SaaS klise (`"✨ #1 Villa Terbaik"`, angka statistik palsu), ikon-dalam-lingkaran-warna-warni massal, atau copywriting bahasa Inggris/Lorem Ipsum.

## 6. Execution & Verification Workflow

- Kerjakan perubahan dalam irisan vertikal kecil sesuai `docs/05-implementation-roadmap.md`.
- Jangan ubah skema/enum/RPC tanpa menyinkronkan `docs/03-database-schema.md`.
- Jangan pernah menaruh rahasia (`SUPABASE_SECRET_KEY`, `RATE_LIMIT_SALT`) di variabel `NEXT_PUBLIC_*` atau mengimpor `src/lib/supabase/admin.ts` di Client Component.
- Sebelum menyelesaikan tugas kode, wajib jalankan dan verifikasi output: `npm run lint`, `npx tsc --noEmit`, `npm run build` (dan cek visual/interaksi lewat Chrome DevTools / Playwright untuk perubahan UI).
