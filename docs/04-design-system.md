# 04 — Design System & Anti-AI-Slop Spec: Villa Pondok Rummi

**Arah Visual:** *Warm Tropical Minimalist (Linen & Earth)* untuk sisi Customer + *Quiet Operational Clarity* untuk sisi Admin.  
**Prinsip Inti:** Sederhana, minimalis, hangat, mudah dipakai tamu segala usia (termasuk di HP), dan **sama sekali tidak terlihat seperti template generik AI**.

---

## 1. Filosofi Desain

1. **Fotografi & Ruang Kosong adalah Pahlawan (Customer):** Biarkan foto Villa Pondok Rummi bernapas dalam bingkai lebar tanpa teks bertumpuk berlebihan atau efek visual murahan.
2. **Satu DNA Hangat antara Customer & Admin:** Panel Admin tidak meloncat ke tema gelap-neon SaaS; ia tetap memakai netral linen-batu yang tenang dengan kepadatan informasi lebih efisien, kontras tinggi, dan angka sejajar (*tabular numerals*).
3. **Kejelasan di Atas Dekorasi:** Setiap tombol, label status, dan langkah booking harus langsung dipahami dalam 3 detik oleh calon tamu di HP.

---

## 2. Sistem Token Warna (Linen & Earth)

### Palet Inti & Pemetaan CSS Variables (Tailwind v4 + shadcn/ui)

| Peran | Nama Token | Hex | OKLCH (Referensi) | Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| Canvas Utama | `--background` | `#FAF8F4` | `oklch(0.980 0.006 85)` | Latar halaman Customer & area kerja Admin |
| Permukaan Sekunder | `--secondary` / `--muted` | `#F2EDE4` | `oklch(0.946 0.012 82)` | Seksi selang-seling, sidebar Admin, skeleton loading |
| Kartu / Elevated | `--card` | `#FFFFFF` | `oklch(1 0 0)` | Kartu form booking, tabel Admin, modal |
| Garis Hairline | `--border` / `--input` | `#E5DDD0` | `oklch(0.896 0.014 78)` | Pembatas `1px` halus pengganti shadow berat |
| Teks Utama | `--foreground` | `#1F1D1A` | `oklch(0.228 0.007 75)` | Judul, isi utama, angka KPI (kontras tinggi AAA) |
| Teks Sekunder | `--muted-foreground` | `#635D54` | `oklch(0.478 0.014 75)` | Deskripsi, metadata, label kolom tabel |
| Aksen Primer | `--primary` | `#3A4D39` | `oklch(0.398 0.044 142)` | Tombol CTA utama (*Booking Sekarang*, *Simpan*), state aktif |
| Aksen Primer Hover | `--primary-hover` | `#2C3B2B` | `oklch(0.328 0.040 142)` | Hover tombol primer |
| Teks di Atas Primer | `--primary-foreground` | `#FAF8F4` | `oklch(0.980 0.006 85)` | Teks tombol primer |
| Aksen Hangat | `--accent-terracotta` | `#A05A3C` | `oklch(0.515 0.095 45)` | Penekanan sangat hemat: indikator *Peak Season*, batas waktu mendesak |

### Warna Semantik Status (Muted Earthy — Bukan Neon)

| Status Booking / Bayar | Background Badge | Teks Badge | Border |
| :--- | :--- | :--- | :--- |
| `confirmed` / `verified` / `Lunas` | `#EAF1EA` | `#2B462C` | `#C8DBC9` |
| `awaiting_payment` / `pending_verification` | `#F8F1E1` | `#7A5317` | `#E9D6AE` |
| `awaiting_confirmation` / `DP Masuk` | `#EAEFF3` | `#2C4A5E` | `#C9D8E2` |
| `cancelled` / `rejected` / `destructive` | `#F8EAE7` | `#843225` | `#E7C5BE` |
| `completed` / `expired` | `#EFECE6` | `#575148` | `#DDD7CC` |

---

## 3. Tipografi & Skala

Gunakan `next/font/google` dengan dua keluarga huruf yang ringan dan legibel:
- **Display Serif (KHUSUS Hero & Judul Seksi Customer):** `Cormorant Garamond` (weights `500`, `600`) atau `Instrument Serif` (`400`) — tracking rapat (`-0.02em`), line-height `1.1`. **Jangan dipakai** untuk label form, tombol, tabel, angka harga, atau panel Admin!
- **UI & Body Sans (Seluruh UI, Form, Harga & Panel Admin):** `Plus Jakarta Sans` (weights `400`, `500`, `600`, `700`).
- **Angka Wajib Sejajar:** Terapkan kelas `tabular-nums` (`font-variant-numeric: tabular-nums`) pada **semua** nominal Rupiah, hitungan malam, KPI Dashboard, kalender harga, dan kolom tanggal/angka di tabel & laporan.

| Level | Gaya | Contoh Penggunaan |
| :--- | :--- | :--- |
| Hero Title (Customer) | Serif, `clamp(2.25rem, 4.5vw, 3.75rem)`, `leading-[1.08]` | *"Villa Pondok Rummi"* |
| Section Title (Customer) | Serif, `clamp(1.75rem, 2.8vw, 2.5rem)`, `leading-[1.15]` | *"Ruang & Fasilitas"* |
| Page Title (Admin) | Sans `1.5rem` (`24px`), `font-semibold`, `tracking-tight` | *"Manajemen Pemesanan"* |
| Body | Sans `1rem` (`16px`) Customer / `0.875rem` (`14px`) Admin, `leading-relaxed` | Paragraf & isi tabel |
| Micro Label | Sans `0.75rem` (`12px`), `font-medium`, `tracking-[0.08em] uppercase`, `#635D54` | Label seksi editorial & header tabel |

---

## 4. Spacing, Radius, Border & Elevasi

- **Container:** Maks `1200px` (`max-w-6xl mx-auto px-5 sm:px-8`) untuk halaman publik; maks `1360px` untuk konten Admin.
- **Border Radius (Terkendali):** `rounded-md` (`6px`) untuk tombol/input, `rounded-lg` (`8px`) untuk kartu & foto, `rounded-full` **hanya** untuk status pill kecil & avatar. Hindari kartu super bulat (`rounded-3xl`) di mana-mana.
- **Elevasi Datar Berbasis Hairline:** Gunakan `border border-[#E5DDD0]` + kontras permukaan (`#FAF8F4` vs `#FFFFFF`) sebagai pemisah utama. **Dilarang** memakai `shadow-lg`/`shadow-xl` pada kartu statis; bayangan halus (`shadow-sm`) hanya diperbolehkan untuk popover kalender, dropdown, dan dialog modal.
- **Ikonografi:** `lucide-react` monokrom dengan `strokeWidth={1.5}` berukuran `16px–20px`.

---

## 5. Blueprint Layout Halaman

### 5.1 Customer — Beranda (`/`)
```text
+-------------------------------------------------------------------+
| [Navbar tipis: Pondok Rummi | Galeri | Cek Pesanan | (Booking)]   |
+-------------------------------------------------------------------+
|  [Editorial Split / Full-Bleed Warm Hero]                         |
|  Judul Serif "Villa Pondok Rummi" + Tagline 1 baris               |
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
- **Print Layout (`/admin/laporan` `@media print`):** Latar putih murni, teks hitam pekat, border tabel tipis `#D4D4D4`, menyembunyikan sidebar/filter/tombol (`print:hidden`), menyertakan kop judul **Villa Pondok Rummi — Laporan Pemesanan & Pendapatan** beserta tanggal cetak.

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
