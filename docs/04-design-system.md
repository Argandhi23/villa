# 04 — Design System & Anti-AI-Slop Spec: Villa

**Arah Visual:** *Warm Lakeside Wood & Nature (Mahogany Kayu & Hijau Asri)* dengan pola tata letak editorial bersih untuk sisi Customer + *Quiet Operational Clarity* untuk sisi Admin.  
**Identitas Brand & Logo:** **Villa Pondok Rumi** dengan emblem arsitektural **rumah villa/pondok ber-atap pelana modern + pintu lengkung + riak tenang Telaga Sarangan** (`VillaLogoMark` / `VillaBrandLockup` + `src/app/icon.svg`, berbasis token Mahogany & Hijau Asri tanpa gradien).  
**Prinsip Inti:** Sederhana, minimalis, hangat, mudah dipakai tamu segala usia (termasuk di HP), dan **sama sekali tidak terlihat seperti template generik AI**.

---

## 1. Filosofi Desain

1. **Fotografi & Ruang Kosong adalah Pahlawan (Customer):** Biarkan foto Villa bernapas dalam bingkai lebar tanpa teks bertumpuk berlebihan atau efek visual murahan.
2. **Satu DNA Hangat antara Customer & Admin:** Panel Admin tidak meloncat ke tema gelap-neon SaaS; ia tetap memakai netral linen-batu yang tenang dengan kepadatan informasi lebih efisien, kontras tinggi, dan angka sejajar (*tabular numerals*).
3. **Kejelasan di Atas Dekorasi:** Setiap tombol, label status, dan langkah booking harus langsung dipahami dalam 3 detik oleh calon tamu di HP.

---

## 2. Sistem Token Warna (Mahogany Kayu & Hijau Asri)

### Palet Inti & Pemetaan CSS Variables (Tailwind v4 + shadcn/ui)

| Peran | Nama Token | Hex | OKLCH (Referensi) | Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| Canvas Utama | `--background` | `#FAF7F2` | `oklch(0.976 0.008 75)` | Latar halaman Customer & area kerja Admin (linen kayu hangat) |
| Permukaan Sekunder | `--secondary` / `--muted` | `#F2EAE0` | `oklch(0.938 0.015 72)` | Seksi selang-seling, sidebar Admin, skeleton loading |
| Kartu / Elevated | `--card` | `#FFFFFF` | `oklch(1 0 0)` | Kartu form booking, tabel Admin, modal |
| Garis Hairline | `--border` / `--input` | `#E3D6C7` | `oklch(0.878 0.019 68)` | Pembatas `1px` halus bernuansa kayu pengganti shadow berat |
| Teks Utama | `--foreground` | `#231A15` | `oklch(0.228 0.018 48)` | Judul, isi utama, angka KPI (kontras tinggi AAA) |
| Teks Sekunder | `--muted-foreground` | `#64564B` | `oklch(0.462 0.020 55)` | Deskripsi, metadata, label kolom tabel |
| Aksen Primer (Mahogany) | `--primary` | `#5E2C1E` | `oklch(0.365 0.072 36)` | Tombol CTA utama (*Booking Sekarang*, *Simpan*), logo rumah, state aktif |
| Aksen Primer Hover | `--primary-hover` | `#482015` | `oklch(0.295 0.062 36)` | Hover tombol primer |
| Teks di Atas Primer | `--primary-foreground` | `#FAF7F2` | `oklch(0.976 0.008 75)` | Teks tombol primer |
| Aksen Alam (Hijau Asri) | `--accent-forest` | `#2E5339` | `oklch(0.402 0.064 150)` | Ikon fasilitas, badge lokasi Sarangan, checklist kamar, riak logo, motif garis |
| Permukaan Hijau Lembut | `--accent-forest-soft` | `#EBF3EC` | `oklch(0.952 0.016 148)` | Latar pill lokasi, badge jumlah unit, nomor kebijakan |
| Border Hijau Lembut | `--accent-forest-border` | `#C5D9C8` | `oklch(0.862 0.030 148)` | Hairline pill/badge bernuansa hijau asri |
| Aksen Hangat (Teak) | `--accent-terracotta` | `#9E4E2E` | `oklch(0.495 0.102 42)` | Penekanan hemat: indikator *Peak Season*, tarif khusus, batas waktu mendesak |

### Warna Semantik Status (Muted Earthy — Hijau Asri & Nada Kayu)

| Status Booking / Bayar | Background Badge | Teks Badge | Border |
| :--- | :--- | :--- | :--- |
| `confirmed` / `verified` / `Lunas` | `#EAF3EC` | `#24472D` | `#C3DBC8` |
| `awaiting_payment` / `pending_verification` | `#F8F0DF` | `#7A4E15` | `#E8D3A8` |
| `awaiting_confirmation` / `DP Masuk` | `#EAEFF3` | `#2C4A5E` | `#C9D8E2` |
| `cancelled` / `rejected` / `destructive` | `#F9EAE7` | `#8F2A22` | `#E8C3BC` |
| `completed` / `expired` | `#EFE9E1` | `#594E45` | `#DDD3C6` |

---

## 3. Tipografi & Skala

Gunakan `next/font/google` dengan dua keluarga huruf yang ringan dan legibel (Hibrida Vilarian + Editorial Hangat):
- **UI, Judul Seksi, Kartu & Panel Admin (Sans):** `Plus Jakarta Sans` (weights `400`, `500`, `600`, `700`) — digunakan untuk judul section (`type-section`), header subhalaman (`type-hero`), tombol, formulir, kartu, harga, dan seluruh panel Admin.
- **Aksen Editorial (Serif Hemat):** `Cormorant Garamond` (weights `400`, `500`, `600`, normal & italic) — dipakai hemat khusus pada aksen editorial Customer (`type-editorial-accent`, quote di Hero Split banner, dan judul ruangan pada strip sorotan). **Jangan dipakai** untuk label form, tombol, tabel, angka harga, atau panel Admin!
- **Angka Wajib Sejajar:** Terapkan kelas `tabular-nums` (`font-variant-numeric: tabular-nums`) pada **semua** nominal Rupiah, hitungan malam, KPI Dashboard, kalender harga, dan kolom tanggal/angka di tabel & laporan.

| Level | Gaya | Contoh Penggunaan |
| :--- | :--- | :--- |
| Editorial Accent (Customer Hero) | Serif, `clamp(2.125rem, 4.2vw, 3.375rem)`, `leading-[1.04]` | *"A Moment by the Lake"* + moto *"Keindahan Alam, Kenyamanan Menginap."* |
| Hero / Subpage Title (Customer) | Sans Bold, `clamp(2rem, 4vw, 3.25rem)`, `leading-[1.08]` | *"Galeri Foto & Informasi"* |
| Section Title (Customer) | Sans Bold, `clamp(1.5rem, 2.5vw, 2.125rem)`, `leading-[1.15]` | *"Eksplorasi Ruangan & Galeri"* |
| Page Title (Admin) | Sans `1.5rem` (`24px`), `font-semibold`, `tracking-tight` | *"Manajemen Pemesanan"* |
| Body | Sans `1rem` (`16px`) Customer / `0.875rem` (`14px`) Admin, `leading-relaxed` | Paragraf & isi tabel |
| Micro Label | Sans `0.75rem` (`12px`), `font-medium`, `tracking-[0.08em] uppercase`, `#635D54` | Label seksi editorial & header tabel |

---

## 4. Spacing, Radius, Border & Elevasi

- **Container:** Kanvas publik `max-w-[1320px]` berbatas hairline samping di dalam margin bermotif garis tropis tipis (`bg-villa-pattern`), isi utama `max-w-6xl mx-auto px-5 sm:px-8`; konten Admin maks `1360px`.
- **Border Radius (Terkendali & Kontekstual):**
  - **Sisi Customer (Adaptasi Vilarian):** `rounded-2xl` (`16px`) untuk kartu ruangan/galeri/booking/FAQ, `rounded-3xl` (`24px`) khusus panel Hero Split & CTA banner utama, `rounded-full` untuk pill navbar, tab filter kategori, dan tombol CTA utama.
  - **Sisi Admin (Operasional Tenang):** Tetap mempertahankan `rounded-md` (`6px`) untuk tombol/input dan `rounded-lg` (`8px`) untuk kartu/tabel operasional.
- **Elevasi Datar Berbasis Hairline:** Gunakan `border border-[#E5DDD0]` + kontras permukaan (`#FAF8F4` vs `#FFFFFF`) sebagai pemisah utama. **Dilarang** memakai `shadow-lg`/`shadow-xl` pada kartu statis; bayangan halus (`shadow-xs`/`shadow-sm`) hanya diperbolehkan untuk pill navbar, floating dock, popover kalender, dropdown, dan dialog modal.
- **Ikonografi:** `lucide-react` monokrom dengan `strokeWidth={1.5}` berukuran `16px–20px`.

---

## 5. Blueprint Layout Halaman

### 5.1 Customer — Beranda (`/`)
```text
+-------------------------------------------------------------------+
| [Navbar pill: V Villa | Beranda | Galeri | Kalender | Cek Pesanan]  |
+-------------------------------------------------------------------+
|  [Editorial Split Banner + Brand Ledger & Kartu Ruangan]          |
|  Judul "Villa" + Tagline 1 baris + Aksen Serif Editorial          |
|  Meta ringkas: 3 Kamar • 3 Kamar Mandi • Maks 10 Tamu             |
|  [Foto Utama Besar Rasio 16:9 / 4:3 — bersih tanpa overlay ramai] |
|  [Quick Availability Bar: Check-in | Check-out | Cek Harga →]     |
+-------------------------------------------------------------------+
|  Tentang Villa (2 kolom asimetris: cerita singkat + detail kunci) |
+-------------------------------------------------------------------+
|  Fasilitas Unggulan (daftar bersih 2-3 kolom, garis hairline,     |
|  ikon 1.5px polos — BUKAN kartu ikon-bulat warna-warni)           |
+-------------------------------------------------------------------+
|  Pratinjau Galeri (grid editorial 1 foto besar + 4 foto pendukung |
|  + tautan "Lihat Semua Foto →")                                   |
+-------------------------------------------------------------------+
|  Ringkasan Tarif & Kebijakan (Weekday / Weekend / Jam Check-in)   |
|  CTA Akhir tenang: "Rencanakan Menginap Anda" + [Booking Sekarang]|
+-------------------------------------------------------------------+
|  [Footer minimalis: Alamat, Maps, WhatsApp, Cek Pesanan]          |
+-------------------------------------------------------------------+
*Mobile (<768px): Sticky bottom bar tipis menampilkan "Mulai Rp .../malam" + tombol "Booking".
```

### 5.2 Customer — Cek Ketersediaan & Booking (`/booking`)
- **Desktop (2 kolom 7:5):**
  - Kiri: Step 1 **Pilih Tanggal** (kalender 2 bulan bersih dengan legenda Tersedia / Dipesan / Peak Season) + Step 2 **Data Tamu** (Nama, WA, Email opsional, Jumlah Tamu, Permintaan Khusus, Checkbox Kebijakan).
  - Kanan (*sticky summary card*): Foto thumbnail kecil + rincian malam (Weekday/Weekend/Special), Total Biaya, Nominal DP Minimal, info batas waktu transfer 24 jam, dan tombol **Ajukan Pemesanan**.

### 5.3 Customer — Cek Status & Pembayaran (`/cek-pesanan`)
- Saat belum lookup: Kartu tunggal terpusat yang tenang (input **Kode Booking** + **Nomor WhatsApp** + tombol **Lihat Status Pesanan**).
- Setelah lookup sukses:
  - Header Kode Booking + Badge Status + Timeline 4 tahap horizontal (desktop) / vertikal (mobile).
  - Jika `awaiting_payment`: Banner hangat menampilkan sisa waktu hold + kartu **Instruksi Transfer** (Nama Bank, No. Rekening + tombol *Salin*, Nominal DP & Total) + form **Unggah Bukti Transfer** + tombol **Kirim Konfirmasi via WhatsApp**.
  - Riwayat pembayaran & status verifikasi (dengan pratinjau struk via Signed URL).

### 5.4 Admin — Shell & Modul Operasional (`/admin/*`)
- **Desktop:** Sidebar kiri `240px` berlatar Warm Sand (`#F2EDE4`) + border kanan `#E5DDD0` berisi 7 tautan bernavigasi jelas (`Dashboard`, `Pemesanan`, `Jadwal Villa`, `Pelanggan`, `Pembayaran`, `Laporan`, `Pengaturan`) + tombol *Lihat Website* & *Keluar*.
- **Mobile (<1024px):** Top header ringkas dengan menu drawer (`Sheet`) agar pemilik villa nyaman memverifikasi bukti transfer langsung dari HP.
- **Kepadatan Data:** KPI cards datar ber-hairline (tanpa dekorasi chart palsu), tabel dengan padding nyaman (`py-3 px-4`), tombol aksi utama tegas, dan pratinjau bukti transfer via dialog/drawer dengan zoom bersih.
- **Print Layout (`/admin/laporan` `@media print`):** Latar putih murni, teks hitam pekat, border tabel tipis `#D4D4D4`, menyembunyikan sidebar/filter/tombol (`print:hidden`), menyertakan kop logo monokrom dan judul **Villa — Laporan Pemesanan & Pendapatan** beserta tanggal cetak.

---

## 6. Daftar Larangan Eksplisit (Anti-AI-Slop Ban List)

| ❌ DILARANG (Ciri AI Slop) | ✅ GANTI DENGAN (Warm Tropical Minimalist) |
| :--- | :--- |
| Gradien ungu/biru/indigo/cyan (`from-indigo-500 to-purple-600`) | Warna solid organik (`#3A4D39` Olive, `#FAF8F4` Linen, `#F2EDE4` Sand) |
| Kartu glassmorphism (`backdrop-blur-xl bg-white/30`) di atas foto | Permukaan solid bersih (`#FFFFFF` atau `#FAF8F4`) ber-hairline `#E5DDD0` |
| Pill badge klise di hero (`"✨ Pengalaman Menginap #1"`, `"🏆 Best Choice"`) | Label mikro faktual tanpa emoji (mis. `"VILLA PRIVAT • 3 KAMAR TIDUR"`) |
| Angka statistik palsu (`"500+ Tamu Bahagia"`, `"4.9★ Rating"`) | Fakta nyata properti dari database (kapasitas tamu, jumlah kamar, fasilitas) |
| Grid kartu dengan ikon dalam lingkaran warna pelangi (`bg-blue-100`, `bg-pink-100`) | Daftar fitur bersih dengan garis hairline & ikon monokrom `1.5px` |
| Shadow dramatis (`shadow-2xl`) & animasi hover meloncat (`hover:-translate-y-2 hover:scale-105`) | Border hairline `1px` + transisi warna/opacity halus `150ms–200ms` |
| Teks placeholder bahasa Inggris / *Lorem Ipsum* / kalimat hiperbola AI | Bahasa Indonesia natural, singkat, hangat, dan informatif |
