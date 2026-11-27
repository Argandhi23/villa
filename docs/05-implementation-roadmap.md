# 05 — Implementation Roadmap & Prompt Playbook: Villa Pondok Rummi

Gunakan dokumen ini sebagai peta eksekusi bertahap dari nol hingga produksi. Kerjakan **satu fase per sesi/prompt** agar setiap irisan vertikal selesai, teruji, dan di-commit rapi sebelum lanjut ke fase berikutnya.

---

## Ringkasan Fase

| Fase | Fokus Utama | Dokumen & Skill Rujukan |
| :---: | :--- | :--- |
| **Phase 0** | Scaffold Next.js (Classic App Router) + Tailwind v4 + shadcn/ui + Token Tema Linen & Earth | `docs/02`, `docs/04`, `villa-design-system`, `shadcn` |
| **Phase 1** | Migrasi SQL Supabase (10 tabel, GiST, RLS, RPC, Storage, `pg_cron`, Seed) + Type Generation | `docs/03`, `supabase-security-rls`, `supabase`, `supabase-postgres-best-practices` |
| **Phase 2** | Halaman Publik Dinamis: Beranda (`/`), Galeri & Fasilitas (`/galeri`), Navbar/Footer | `docs/01`, `docs/02`, `docs/04`, `villa-design-system`, `impeccable` |
| **Phase 3** | Kalender Ketersediaan, Kalkulator Harga & Form Booking Publik (`/booking`) | `docs/01`, `docs/02`, `docs/03`, `villa-booking-domain`, `supabase-security-rls` |
| **Phase 4** | Cek Status (`/cek-pesanan`), Info Rekening, Unggah Bukti Privat & Click-to-WhatsApp | `docs/01`, `docs/02`, `docs/03`, `villa-booking-domain`, `supabase-security-rls` |
| **Phase 5** | Admin Auth (`/admin/login`), Shell Admin, Dashboard KPI (`/admin`) & Manajemen Pemesanan (`/admin/pemesanan` incl. Reschedule & Diskon) | `docs/01`, `docs/02`, `docs/03`, `docs/04`, `villa-booking-domain`, `supabase-security-rls` |
| **Phase 6** | Kalender Jadwal (`/admin/jadwal`), Pelanggan (`/admin/pelanggan`), Pembayaran (`/admin/pembayaran`), Laporan PDF/Excel (`/admin/laporan`) & Pengaturan Villa (`/admin/pengaturan`) | `docs/01`, `docs/02`, `docs/03`, `docs/04`, `villa-booking-domain`, `villa-design-system` |
| **Phase 7** | Audit Anti-AI-Slop (`impeccable`), Aksesibilitas, Uji E2E Playwright & Deploy Vercel + Supabase Cloud | `docs/04`, `impeccable`, `a11y-debugging`, `deployments-cicd`, `verification-before-completion` |

---

## Detail Fase & Template Prompt Siap Pakai

### Phase 0 — Project Scaffold & Design System Foundation
- **Deliverables:** `create-next-app` (TypeScript, App Router, Tailwind v4, ESLint, `src/`), `shadcn/ui` init, font (`Cormorant Garamond` + `Plus Jakarta Sans`), token warna *Warm Tropical Minimalist* di `src/app/globals.css`, `.env.example`, helper `src/lib/format.ts`, `src/lib/phone.ts`, `src/lib/whatsapp.ts`, `src/lib/pricing.ts` (+ unit test untuk pricing, normalisasi WA, dan `wa.me`), serta client Supabase (`browser.ts`, `server.ts`, `admin.ts`).
- **Gerbang Verifikasi:** `npm run lint`, `npx tsc --noEmit`, `npm run build`, dan unit test `pricing`/`phone`/`whatsapp` lulus 100%.
- **Template Prompt:**
  > Kerjakan **Phase 0** dari `docs/05-implementation-roadmap.md`. Baca `docs/02-architecture.md` dan `docs/04-design-system.md`, gunakan skill `shadcn` dan `villa-design-system`. Scaffold Next.js Classic App Router (tanpa `cacheComponents`), setup token tema Linen & Earth di `globals.css`, siapkan `.env.example`, Supabase clients, dan helper `format`/`phone`/`whatsapp`/`pricing` lengkap dengan unit test-nya.

### Phase 1 — Supabase Schema, RLS, Atomic RPCs, Storage & Seed
- **Deliverables:** Migrasi SQL via Supabase CLI (`supabase migration new`) sesuai `docs/03-database-schema.md` (10 tabel, `private.is_admin()`, GiST exclusion constraint, semua atomic RPCs, RLS policies modern, Storage buckets `villa-gallery` & `payment-proofs`, `pg_cron` job, seed data awal), dan generate TypeScript types (`src/types/database.ts`).
- **Gerbang Verifikasi:** `supabase db advisors` bersih (zero critical/high security warning), uji SQL membuktikan double-booking ditolak GiST, `anon` tidak bisa `SELECT` `bookings`/`customers`/`payments`, dan expired hold otomatis terbuka kembali.
- **Template Prompt:**
  > Kerjakan **Phase 1** dari `docs/05-implementation-roadmap.md`. Baca `docs/03-database-schema.md` dan aktifkan skill `supabase-security-rls`, `supabase`, serta `supabase-postgres-best-practices`. Buat migrasi SQL lengkap, terapkan ke Supabase, jalankan security advisor dan verifikasi constraint anti-double-booking + RLS, lalu generate TypeScript database types.

### Phase 2 — Public Storefront: Beranda (`/`) & Galeri (`/galeri`)
- **Deliverables:** Public layout (`Navbar`, `Footer`, mobile sticky CTA), Homepage (`/`) dinamis dengan `revalidateTag` (`villa-settings`, `villa-facilities`, `villa-gallery`), halaman Galeri & Fasilitas (`/galeri`) dengan filter kategori ruangan dinamis dan lightbox aksesibel.
- **Gerbang Verifikasi:** `npm run build` lulus, cek tampilan desktop (`1440px`) & mobile (`390px`) lewat Playwright/Chrome DevTools memenuhi seluruh kriteria `docs/04-design-system.md` (zero AI slop).
- **Template Prompt:**
  > Kerjakan **Phase 2** dari `docs/05-implementation-roadmap.md`. Baca `docs/01-prd.md` (C1–C2), `docs/02-architecture.md`, dan `docs/04-design-system.md`. Aktifkan skill `villa-design-system` dan `impeccable`. Bangun Beranda (`/`) dan Galeri (`/galeri`) yang 100% dinamis dari Supabase dengan tampilan Warm Tropical Minimalist yang tenang dan mobile-friendly.

### Phase 3 — Cek Ketersediaan & Formulir Pemesanan (`/booking`)
- **Deliverables:** Kalender ketersediaan 2 bulan / 1 bulan (membaca `get_public_availability` + `special_rates`), kalkulator rincian biaya & DP real-time, formulir booking Zod + honeypot, `createGuestBookingAction` memanggil RPC atomik `create_guest_booking`, penanganan bentrok tanggal & rate-limit ramah Bahasa Indonesia.
- **Gerbang Verifikasi:** Uji alur pilih tanggal -> kalkulasi weekday/weekend/special -> submit booking -> verifikasi tanggal langsung terkunci di kalender, batas 1 hold aktif per WA bekerja, dan rentang bentrok ditolak ramah.
- **Template Prompt:**
  > Kerjakan **Phase 3** dari `docs/05-implementation-roadmap.md`. Baca `docs/01-prd.md` (C3–C4), `docs/02-architecture.md`, dan `docs/03-database-schema.md`. Aktifkan skill `villa-booking-domain`, `supabase-security-rls`, dan `villa-design-system`. Bangun halaman `/booking` lengkap dengan kalender ketersediaan, rincian harga per malam, dan Server Action booking atomik anti-spam.

### Phase 4 — Cek Status (`/cek-pesanan`), Pembayaran & Unggah Bukti
- **Deliverables:** Halaman `/cek-pesanan` dengan verifikasi server-side `(booking_code, whatsapp_number)`, timeline status 4 tahap, countdown batas bayar 24 jam, kartu rekening + tombol salin, form unggah bukti transfer ke bucket privat `payment-proofs` (validasi MIME/magic-bytes/5MB/maks 5 file), pratinjau via Signed URL, dan tombol Click-to-WhatsApp (`wa.me`).
- **Gerbang Verifikasi:** Kode/WA salah menampilkan error seragam + terkena rate limit; unggah bukti mengubah `awaiting_payment` -> `awaiting_confirmation` dan menjeda `hold_expires_at`; URL bukti adalah Signed URL privat.
- **Template Prompt:**
  > Kerjakan **Phase 4** dari `docs/05-implementation-roadmap.md`. Baca `docs/01-prd.md` (C5–C6), `docs/02-architecture.md`, dan `docs/03-database-schema.md`. Aktifkan skill `villa-booking-domain` dan `supabase-security-rls`. Bangun `/cek-pesanan` lengkap dengan lookup aman, kartu instruksi rekening, upload bukti transfer privat, Signed URL preview, dan tombol WhatsApp.

### Phase 5 — Admin Auth, Dashboard KPI & Manajemen Pemesanan
- **Deliverables:** `/admin/login` (closed login), `proxy.ts`/`middleware.ts` + `requireAdmin()` server guard, Admin responsive shell (sidebar desktop + drawer mobile), Dashboard (`/admin` — 5 KPI + antrean verifikasi + reservasi mendatang), Manajemen Pemesanan (`/admin/pemesanan` & `/admin/pemesanan/[id]` — cari/filter, buat booking manual, ubah status, **reschedule langsung**, **diskon & biaya tambahan**, 1-klik WA pelanggan).
- **Gerbang Verifikasi:** User non-admin / belum login selalu dialihkan ke `/admin/login` dan API/Action menolak `401/403`; reschedule menolak tanggal bentrok & mendeteksi `overpaid_amount`; diskon/extra charge memperbarui `total_amount` & `remaining_amount` secara akurat.
- **Template Prompt:**
  > Kerjakan **Phase 5** dari `docs/05-implementation-roadmap.md`. Baca `docs/01-prd.md` (A1–A2), `docs/02-architecture.md`, `docs/03-database-schema.md`, dan `docs/04-design-system.md`. Aktifkan skill `supabase-security-rls`, `villa-booking-domain`, dan `villa-design-system`. Bangun autentikasi Admin, Dashboard KPI, dan Manajemen Pemesanan termasuk booking manual, reschedule langsung, dan diskon/biaya tambahan.

### Phase 6 — Jadwal, Pelanggan, Pembayaran, Laporan (PDF/Excel) & Pengaturan Villa
- **Deliverables:**
  - `/admin/jadwal` (kalender bulanan booking + CRUD `blocked_dates` & `special_rates`)
  - `/admin/pelanggan` & `/admin/pelanggan/[id]` (direktori tamu, edit alamat/catatan, riwayat booking)
  - `/admin/pembayaran` (ledger + verifikasi/tolak bukti dengan auto-confirm & hold-reset + catat bayar/refund manual)
  - `/admin/laporan` + `/api/admin/reports/export` (filter harian/bulanan/tahunan/kustom, `@media print` A4 PDF, ekspor `.xlsx` via `exceljs` & `.csv`)
  - `/admin/pengaturan` (5 tab dinamis + upload/reorder/cover galeri ke `villa-gallery` + `revalidateTag`)
- **Gerbang Verifikasi:** Perubahan pengaturan langsung memperbarui Beranda/Galeri; verifikasi DP auto-confirm booking; tolak bukti mereset `hold_expires_at`; ekspor `.xlsx` terbuka rapi dengan 3 sheet dan angka kas/okupansi cocok dengan DB.
- **Template Prompt:**
  > Kerjakan **Phase 6** dari `docs/05-implementation-roadmap.md`. Baca `docs/01-prd.md` (A3–A7), `docs/02-architecture.md`, `docs/03-database-schema.md`, dan `docs/04-design-system.md`. Bangun modul Jadwal Villa, Data Pelanggan, Manajemen Pembayaran, Laporan PDF/Excel (`exceljs`), dan Pengaturan Informasi Villa 5 tab lengkap dengan cache revalidation.

### Phase 7 — Final Polish, Accessibility, E2E & Production Deploy
- **Deliverables:** Audit desain menyeluruh menggunakan skill `impeccable` (`/critique`, `/polish`, `/audit`) & `villa-design-system`, audit aksesibilitas (`a11y-debugging`) & LCP (`debug-optimize-lcp`), uji E2E alur lengkap Customer -> Upload Bukti -> Admin Verifikasi -> Laporan Export, serta deploy ke **Vercel** + konfigurasi env vars & Supabase production Auth redirect URLs.
- **Gerbang Verifikasi:** `npm run lint`, `npx tsc --noEmit`, `npm run build` zero errors; seluruh skenario E2E lulus di browser; deploy Vercel production berhasil dan halaman live terverifikasi.
- **Template Prompt:**
  > Kerjakan **Phase 7** dari `docs/05-implementation-roadmap.md`. Jalankan audit desain anti-AI-slop (`impeccable` & `villa-design-system`), cek aksesibilitas dan performa, jalankan uji alur penuh Customer-ke-Admin di browser, lalu bantu siapkan deployment produksi ke Vercel + Supabase Cloud.
