# 02 — System Architecture: Villa Pondok Rummi

**Target Stack:** Next.js (Classic App Router, TypeScript strict) + Tailwind CSS v4 + shadcn/ui + Supabase + Vercel

---

## 1. Gambaran Arsitektur Sistem

```mermaid
flowchart LR
  subgraph Client["Browser (Customer & Admin)"]
    PubUI["Halaman Publik\n/, /galeri, /booking, /cek-pesanan"]
    AdmUI["Panel Admin\n/admin/*"]
  end

  subgraph Next["Next.js App Router (Vercel)"]
    RSC["Server Components\n(Classic Cache + Dynamic SSR)"]
    SA["Server Actions\n(Zod + Rate Limit + Auth Guard)"]
    API["Route Handlers\n(/api/admin/reports/export)"]
    Proxy["Auth Guard\n(proxy.ts / middleware.ts)"]
  end

  subgraph Supa["Supabase Cloud"]
    PG["PostgreSQL + RLS + GiST\n+ Atomic RPCs + pg_cron"]
    Auth["Supabase Auth\n(Closed Admin Login)"]
    PubBucket["Storage: villa-gallery\n(Public Read, Admin Write)"]
    PrivBucket["Storage: payment-proofs\n(Private + Signed URLs)"]
  end

  PubUI --> RSC
  PubUI --> SA
  AdmUI --> Proxy --> RSC
  AdmUI --> SA
  AdmUI --> API
  RSC --> PG
  RSC --> PubBucket
  SA --> PG
  SA --> Auth
  SA --> PrivBucket
  SA --> PubBucket
  API --> PG
```

---

## 2. Struktur Folder Next.js App Router

```text
src/
├── app/
│   ├── layout.tsx                        # Root layout, Plus Jakarta Sans + serif display font, metadata ID
│   ├── globals.css                       # Tailwind v4 @import + @theme inline Warm Tropical Minimalist tokens + @media print
│   ├── (public)/
│   │   ├── layout.tsx                    # Public Navbar + Footer + Mobile Sticky CTA
│   │   ├── page.tsx                      # Homepage (C1) — cached via revalidateTag
│   │   ├── galeri/page.tsx               # Galeri & Fasilitas Lengkap (C2) — cached via revalidateTag
│   │   ├── booking/page.tsx              # Cek Ketersediaan + Form Pemesanan (C3 & C4)
│   │   └── cek-pesanan/page.tsx          # Cek Status + Info Rekening + Unggah Bukti (C5 & C6)
│   ├── (admin)/
│   │   ├── admin/
│   │   │   ├── login/page.tsx            # Halaman Login Admin Tertutup (tanpa layout sidebar)
│   │   │   └── (protected)/
│   │   │       ├── layout.tsx            # Server Auth Guard (requireAdmin) + Admin Shell & Mobile Nav
│   │   │       ├── page.tsx              # Dashboard KPI & Antrean Verifikasi (A1)
│   │   │       ├── pemesanan/
│   │   │       │   ├── page.tsx          # Daftar Pemesanan & Filter (A2)
│   │   │       │   └── [id]/page.tsx     # Detail, Reschedule, Diskon/Biaya Tambahan, WA (A2)
│   │   │       ├── jadwal/page.tsx       # Kalender Jadwal, Blokir Tanggal & Peak Rates (A3)
│   │   │       ├── pelanggan/
│   │   │       │   ├── page.tsx          # Direktori Pelanggan (A4)
│   │   │       │   └── [id]/page.tsx     # Detail & Riwayat Pemesanan Pelanggan (A4)
│   │   │       ├── pembayaran/page.tsx   # Buku Besar Pembayaran & Verifikasi Bukti (A5)
│   │   │       ├── laporan/page.tsx      # Laporan Periode & Print PDF View (A6)
│   │   │       └── pengaturan/page.tsx   # Pengaturan Informasi Villa 5 Tab (A7)
│   └── api/
│       └── admin/
│           └── reports/
│               └── export/route.ts       # Streaming Excel (.xlsx via exceljs) & CSV (auth-guarded)
├── components/
│   ├── ui/                               # Komponen shadcn/ui ter-kustomisasi tema Linen & Earth
│   └── shared/                           # Format Rupiah, StatusBadge, WhatsAppButton, EmptyState
├── features/                             # Feature-sliced modules (actions, schemas, queries, components)
│   ├── villa/                            # Public villa read queries & Admin settings actions
│   ├── availability/                     # Public availability fetch, calendar UI & pricing preview
│   ├── booking/                          # Guest booking action, lookup action, Admin booking & reschedule
│   ├── payments/                         # Proof upload action, signed URL helper, verify/reject actions
│   ├── customers/                        # Admin customer queries & edit actions
│   └── reports/                          # Report query, print layout & exceljs builder
└── lib/
    ├── supabase/
    │   ├── browser.ts                    # createBrowserClient (NEXT_PUBLIC_SUPABASE_URL + PUBLISHABLE/ANON KEY)
    │   ├── server.ts                     # createServerClient (@supabase/ssr + cookies()) untuk Admin & SSR
    │   └── admin.ts                      # import "server-only" + SUPABASE_SECRET_KEY (KHUSUS server actions tervalidasi)
    ├── auth.ts                           # requireAdmin() helper (getUser/getClaims + admin_users verification)
    ├── pricing.ts                        # Pure JS nightly pricing preview (mirror exact SQL logic)
    ├── phone.ts                          # Normalisasi nomor WhatsApp Indonesia -> 628...
    ├── whatsapp.ts                       # Builder URL https://wa.me/... dengan template pesan ID
    ├── format.ts                         # Format Rupiah (id-ID), tanggal lokal, zona Asia/Jakarta
    └── security.ts                       # Salted SHA-256 IP hash (RATE_LIMIT_SALT), MIME/magic-byte file check
```

---

## 3. Strategi Rendering & Caching (Classic Next.js App Router)

Proyek ini **secara sadar menggunakan Classic App Router** (tanpa `cacheComponents: true`) agar cookie sesi `@supabase/ssr` pada `/admin/*` berjalan deterministik tanpa bentrok batas static/dynamic `use cache`.

| Route / Data | Strategi Rendering | Cache / Revalidasi |
| :--- | :--- | :--- |
| `/` & `/galeri` (`villa_settings`, `villa_facilities`, `villa_gallery`) | Server Component dengan data ter-cache (`unstable_cache` / tagged fetch) | Tag: `villa-settings`, `villa-facilities`, `villa-gallery`; otomatis `revalidateTag(...)` saat Admin menyimpan Pengaturan Villa. |
| `/booking` (ketersediaan tanggal & tarif khusus) | Dynamic SSR / Fresh server fetch (no stale cache) | Selalu memanggil `get_public_availability` segar agar status tanggal real-time. |
| `/cek-pesanan` | Dynamic SSR + Server Action lookup | Tidak di-cache (`no-store`); tidak menaruh data PII di URL atau HTML awal sebelum verifikasi `(kode, WA)`. |
| `/admin/*` | Dynamic SSR diproteksi `requireAdmin()` | `no-store`; setiap mutasi Admin memanggil `revalidatePath("/admin/...", "layout")` + `revalidateTag(...)` jika mengubah info publik villa. |

---

## 4. Topologi Supabase Client & Batas Keamanan

1. **`src/lib/supabase/browser.ts` (Client Component):**
   - Hanya memakai `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (atau `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Dipakai **hanya** untuk form login Admin (`/admin/login`) dan operasi UI non-sensitif. **Tidak pernah** query langsung ke `bookings`, `customers`, atau `payments` dari browser publik.
2. **`src/lib/supabase/server.ts` (Server Components, Server Actions, Route Handlers — konteks user/Admin):**
   - Memakai `@supabase/ssr` `createServerClient` dengan Next.js `cookies()`.
   - Dipakai untuk seluruh query & mutasi panel Admin — mewarisi RLS penuh sehingga Postgres tetap memverifikasi `private.is_admin()` sebagai *defense-in-depth*!
3. **`src/lib/supabase/admin.ts` (Strictly Server-Only):**
   - Baris pertama wajib `import "server-only";`.
   - Memakai `SUPABASE_SECRET_KEY` (atau `SUPABASE_SERVICE_ROLE_KEY`) dengan `auth: { autoRefreshToken: false, persistSession: false }`.
   - **Hanya boleh dipanggil** di dalam Server Actions publik yang sudah tervalidasi ketat oleh Zod + honeypot + rate limit:
     - `createGuestBookingAction` (memanggil RPC `create_guest_booking`)
     - `lookupGuestBookingAction` (verifikasi `booking_code` + `normalized_whatsapp`, cek rate limit, buat Signed URL bukti)
     - `uploadGuestProofAction` (verifikasi `booking_code` + `normalized_whatsapp`, validasi file, upload ke bucket privat `payment-proofs`, insert baris `payments` + update status booking atomik).
   - **Dilarang keras** memakai `admin.ts` untuk rute `/admin/*` sehari-hari (gunakan `server.ts` agar RLS Admin selalu teruji dan aktif).

---

## 5. Autentikasi & Proteksi Panel Admin

1. **Refresh Sesi (`src/proxy.ts` atau `src/middleware.ts` sesuai versi Next.js):**
   - Menyegarkan token sesi `@supabase/ssr` pada rute `/admin/*` dan `/api/admin/*`.
   - Mengarahkan permintaan tak terautentikasi dari `/admin/*` (kecuali `/admin/login`) ke `/admin/login`.
2. **Server Layout Guard (`src/lib/auth.ts` -> `requireAdmin()`):**
   - Dipanggil di `src/app/(admin)/admin/(protected)/layout.tsx`, setiap Admin Server Action, dan setiap `/api/admin/*` Route Handler (karena middleware tidak pernah boleh menjadi satu-satunya lapisan pertahanan).
   - Memanggil `const { data: { user }, error } = await supabase.auth.getUser()` (bukan `getSession()`!), lalu memverifikasi keberadaan `user.id` di tabel `admin_users` melalui query ber-RLS. Jika gagal -> `redirect("/admin/login")` atau return `401/403`.
3. **Closed Signup:** Registrasi akun baru dinonaktifkan di Supabase Auth settings. Akun Admin pertama dibuat melalui Supabase Dashboard / CLI lalu didaftarkan ke tabel `public.admin_users`.

---

## 6. Kontrak Server Actions & Penanganan Error

Setiap Server Action mengembalikan tipe diskriminasi yang seragam (`ActionResult<T>`):

```ts
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | "VALIDATION_ERROR"
        | "DATE_CONFLICT"
        | "RATE_LIMITED"
        | "ACTIVE_HOLD_EXISTS"
        | "NOT_FOUND"
        | "UNAUTHORIZED"
        | "UPLOAD_ERROR"
        | "INTERNAL_ERROR";
      message: string; // Selalu Bahasa Indonesia ramah pengguna
      fieldErrors?: Record<string, string[]>;
    };
```

### Kontrak Utama
- **Normalisasi WhatsApp (`src/lib/phone.ts`):** Hapus spasi/strip/tanda kurung; ubah awalan `08...` -> `628...`, `+628...` -> `628...`; validasi panjang `10–15` digit numerik berawalan `628`.
- **IP Hashing (`src/lib/security.ts`):** Ambil IP dari header `x-forwarded-for` (entry pertama) atau `x-real-ip` di Vercel, lalu hitung `SHA-256("${RATE_LIMIT_SALT}:${ip}")`. IP mentah tidak pernah ditulis ke database atau log.
- **Upload Bukti Transfer (`uploadGuestProofAction`):**
  1. Validasi pasangan `(booking_code, whatsapp_number)` + cek rate limit (`upload_payment_proof`).
  2. Cek status booking (`awaiting_payment`, `awaiting_confirmation`, atau `confirmed` dengan `remaining_amount > 0`) dan cek jumlah unggahan existing `< 5`.
  3. Validasi ukuran `<= 5 * 1024 * 1024` byte, ekstensi + MIME + *magic bytes* header file (`FFD8FF` JPEG, `89504E47` PNG, `52494646..57454250` WEBP, `25504446` PDF).
  4. Upload ke `payment-proofs/${booking.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`.
  5. Panggil RPC atomik untuk mencatat baris `payments` (`pending_verification`) dan mengubah `awaiting_payment` -> `awaiting_confirmation` (`hold_expires_at = NULL`). Jika langkah DB gagal, hapus file orphan dari Storage.

---

## 7. Arsitektur Laporan & Ekspor (PDF & Excel)

- **Cetak / PDF:** Halaman `/admin/laporan` merender komponen `PrintableReportView` dengan aturan `@media print` di `globals.css`:
  - Menyembunyikan sidebar, topbar, filter kontrol, dan tombol aksi (`print:hidden`).
  - Memformat header resmi **Villa Pondok Rummi**, rentang periode, tabel KPI, serta rincian pemesanan & kas dalam ukuran A4 bersih (`@page { size: A4; margin: 14mm; }`, `break-inside: avoid` pada baris/kartu).
- **Ekspor Excel & CSV (`/api/admin/reports/export`):**
  - Method `GET` dengan query `?from=YYYY-MM-DD&to=YYYY-MM-DD&format=xlsx|csv` (divalidasi Zod + `requireAdmin()`).
  - Memanggil RPC `get_financial_report` dan detail baris periode tersebut.
  - Untuk `xlsx`: menggunakan **`exceljs`** untuk menghasilkan 3 worksheet terformat rapi (`Ringkasan`, `Pemesanan`, `Pembayaran`) dengan format angka Rupiah (`"Rp" #,##0`) dan lebar kolom otomatis.
  - Untuk `csv`: menyertakan UTF-8 BOM (`\uFEFF`) agar angka & teks Bahasa Indonesia terbuka bersih di Microsoft Excel Windows.

---

## 8. Kontrak Environment Variables (`.env.example`)

```env
# Public (aman dikirim ke browser)
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-or-anon-key>

# Server-Only (JANGAN PERNAH pakai prefix NEXT_PUBLIC_)
SUPABASE_SECRET_KEY=<supabase-secret-or-service-role-key>
RATE_LIMIT_SALT=<random-32-byte-hex-secret>
```
