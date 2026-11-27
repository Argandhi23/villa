# 01 — Product Requirements Document (PRD): Villa Pondok Rummi

**Versi:** 1.0  
**Target Stack:** Next.js (Classic App Router) + Supabase + Vercel  
**Bahasa UI:** Bahasa Indonesia penuh (`Rp`, locale `id-ID`, default WIB `Asia/Jakarta`)

---

## 1. Ringkasan Produk & Model Bisnis

**Villa Pondok Rummi** adalah website resmi sekaligus sistem informasi manajemen properti untuk **1 unit villa utuh yang disewa eksklusif per malam** (*whole-property exclusive rental*).

Sistem dibagi menjadi dua area utama:
1. **Portal Pelanggan (Customer — Publik, Tanpa Login):** Mengenal Villa Pondok Rummi, melihat galeri & fasilitas, mengecek ketersediaan tanggal beserta kalkulasi harga real-time, mengajukan pemesanan, melihat instruksi pembayaran & mengunggah bukti transfer, serta melacak status pemesanan menggunakan **Kode Booking + Nomor WhatsApp**.
2. **Panel Pengelola (Admin — Single Role, Login Tertutup):** Mengelola operasional harian villa secara menyeluruh: Dashboard KPI, Manajemen Pemesanan (termasuk booking manual, reschedule langsung, diskon & biaya tambahan), Kalender Jadwal (booking, blokir tanggal, tarif peak season), Data Pelanggan, Manajemen Pembayaran (DP, pelunasan, tambahan, refund), Laporan Periode (Cetak PDF & Ekspor Excel), serta Pengaturan Informasi Villa yang 100% dinamis.

---

## 2. Aturan Bisnis Inti (Domain Rules)

### 2.1 Satuan Sewa & Kalender
- 1 booking aktif memblokir seluruh properti pada interval setengah-terbuka `[check_in, check_out)` — artinya tanggal `check_out` tamu A tersedia sebagai tanggal `check_in` tamu B di hari yang sama.
- Minimal menginap: **1 malam** (`check_out > check_in`). Maksimal menginap per booking online: default **30 malam** (mencegah kesalahan input).
- Tanggal yang **tidak tersedia** pada kalender publik terdiri dari:
  1. Tanggal dalam `stay_range` booking berstatus `awaiting_payment` (selama `hold_expires_at > now()`), `awaiting_confirmation`, atau `confirmed`.
  2. Tanggal yang berada dalam tabel `blocked_dates` (perawatan/renovasi/pemakaian pemilik).
  3. Tanggal sebelum hari ini (`< CURRENT_DATE` zona waktu `Asia/Jakarta`).

### 2.2 Struktur Harga, Diskon, Biaya Tambahan & DP
- **Tarif Malam Reguler:** `weekday_price` dan `weekend_price` diatur di `villa_settings`. Default malam weekend adalah **Jumat & Sabtu** (`weekend_nights = [5, 6]` dengan konvensi `0=Minggu .. 6=Sabtu`), dapat diubah di Pengaturan Villa.
- **Tarif Tanggal Khusus (*Peak Season / Override*):** Tabel `special_rates` dapat menetapkan tarif khusus per tanggal tertentu (mis. Libur Lebaran, Natal, Tahun Baru) dengan label keterangan. Jika suatu tanggal ada di `special_rates`, tarif khusus **menimpa** tarif weekday/weekend.
- **Snapshot Finansial Imutabel:** Saat booking dibuat, sistem menyimpan:
  - `nights_count`
  - `price_breakdown`: daftar rincian per malam `[{ date, rate_type: "weekday" | "weekend" | "special", label, price }]`
  - `subtotal_amount`: jumlah seluruh malam
  - `discount_amount` (default `0`, maks `subtotal_amount`) & `discount_reason` (khusus Admin)
  - `extra_charge_amount` (default `0`) & `extra_charge_note` (mis. *extra bed*, *late check-out* — khusus Admin)
  - `total_amount = subtotal_amount - discount_amount + extra_charge_amount`
  - `dp_percentage_snapshot` (disalin dari `villa_settings.dp_percentage`, default `50%`)
  - `dp_amount = ROUND((subtotal_amount - discount_amount) * dp_percentage_snapshot / 100.0)`
- Perubahan harga di `villa_settings` atau `special_rates` di masa depan **tidak pernah mengubah** rincian booking yang sudah ada.

### 2.3 Booking & Payment State Machine

#### Status Pemesanan (`booking_status`)
| Status (DB) | Label UI (ID) | Blokir Kalender? | Penjelasan & Pemicu |
| :--- | :--- | :---: | :--- |
| `awaiting_payment` | Menunggu Pembayaran | **Ya** (sementara) | Status awal saat tamu mengirim form booking. Tanggal dikunci hingga `hold_expires_at` (`created_at + hold_hours`, default 24 jam). |
| `awaiting_confirmation` | Menunggu Konfirmasi | **Ya** (tertahan) | Tamu telah mengunggah bukti transfer. `hold_expires_at` dijeda (`NULL`) agar booking tidak hangus saat menunggu pemeriksaan Admin. |
| `confirmed` | Dikonfirmasi | **Ya** | Admin memverifikasi pembayaran hingga `net_paid_amount >= dp_amount`, atau Admin melakukan konfirmasi manual (VIP/bayar di tempat). |
| `completed` | Selesai | Tidak | Masa menginap selesai dan ditandai Admin sebagai `completed`. |
| `cancelled` | Dibatalkan | Tidak | Dibatalkan oleh Admin (dengan alasan opsional). Tanggal langsung terbuka kembali. |
| `expired` | Kedaluwarsa | Tidak | Melewati `hold_expires_at` dalam status `awaiting_payment` tanpa bukti transfer/konfirmasi. Tanggal langsung terbuka kembali. |

#### Aturan Pembayaran (`payment_type` & `payment_status`)
- **Tipe (`payment_type`):** `dp`, `pelunasan`, `tambahan`, `refund`.
- **Status (`payment_status`):** `pending_verification` (*Menunggu Verifikasi*), `verified` (*Terverifikasi*), `rejected` (*Ditolak*).
- **Nominal selalu positif (`amount > 0`):** `dp`, `pelunasan`, dan `tambahan` bernilai kas masuk (`+`); `refund` bernilai kas keluar (`-`).
- **Kalkulasi Turunan per Booking:**
  - `net_paid_amount = SUM(verified dp/pelunasan/tambahan) - SUM(verified refund)`
  - `remaining_amount = GREATEST(0, total_amount - net_paid_amount)`
  - `overpaid_amount = GREATEST(0, net_paid_amount - total_amount)`
  - **Badge Pembayaran:** `Belum Bayar` (`net = 0`), `Sebagian` (`0 < net < dp_amount`), `DP Masuk` (`dp_amount <= net < total_amount`), `Lunas` (`net >= total_amount`), ditambah penanda `Perlu Refund` bila `overpaid_amount > 0`.
- **Transisi Otomatis Verifikasi & Penolakan:**
  1. Saat tamu mengunggah bukti di `/cek-pesanan`: baris `payments` dibuat (`pending_verification`), dan jika booking berstatus `awaiting_payment`, status berubah ke `awaiting_confirmation` dengan `hold_expires_at = NULL`.
  2. Saat Admin klik **Verifikasi** (bisa mengoreksi nominal & metode aktual dari struk): status pembayaran menjadi `verified`. Jika booking berstatus `awaiting_payment` atau `awaiting_confirmation` dan `net_paid_amount >= dp_amount`, booking otomatis naik ke `confirmed`.
  3. Saat Admin klik **Tolak** (wajib isi alasan penolakan): status pembayaran menjadi `rejected`. Jika booking masih `awaiting_confirmation` dan tidak ada pembayaran `pending_verification` lain, status kembali ke `awaiting_payment` dengan `hold_expires_at = now() + hold_hours` yang diperbarui agar tamu asli sempat mengunggah ulang bukti yang benar, sementara bukti palsu/terbengkalai akan otomatis kedaluwarsa.

### 2.4 Anti-Spam & Perlindungan Inventori (Tanpa Layanan Eksternal)
- Field *honeypot* tersembunyi pada form booking publik (ditolak halus bila terisi bot).
- Maksimal **1 booking aktif berstatus `awaiting_payment`** secara bersamaan per nomor WhatsApp ternormalisasi (`628...`) **dan** per IP ter-hash (`requester_ip_hash`, salted SHA-256).
- Rate limit berbasis PostgreSQL (`rate_limit_events`):
  - Buat booking publik: maks **5 percobaan / 15 menit** per IP hash.
  - Cek status (`/cek-pesanan`): maks **15 percobaan / 15 menit** per IP hash.
  - Unggah bukti transfer: maks **5 file total per booking** dan **5 percobaan / 15 menit** per IP hash.

---

## 3. Spesifikasi Fitur Pelanggan (Customer — 6 Modul)

### C1. Halaman Beranda (`/`)
- **Konten:** Hero editorial menampilkan foto unggulan Villa Pondok Rummi, nama properti, tagline singkat, lokasi singkat, ringkasan kapasitas (tamu, kamar tidur, kamar mandi), deskripsi hangat, highlight 4–6 fasilitas unggulan, pratinjau galeri pilihan, ringkasan tarif ("Mulai dari Rp .../malam"), dan CTA utama **Booking Sekarang** + tautan **Cek Pesanan**.
- **Kriteria Terima:**
  - Seluruh data tampil dinamis dari `villa_settings`, `villa_facilities`, dan `villa_gallery`.
  - Mobile-first: CTA booking selalu mudah dijangkau (termasuk *sticky bottom bar* ringan di layar mobile).

### C2. Informasi & Galeri Villa (`/galeri` & seksi terintegrasi di `/`)
- **Konten:**
  - Galeri foto dengan filter kategori ruangan (`Semua`, `Kamar Tidur`, `Ruang Keluarga`, `Kolam Renang`, `Dapur & Makan`, `Taman & Eksterior`, `Kamar Mandi`) dan tampilan *lightbox* bersih dengan navigasi keyboard/swipe.
  - Daftar lengkap fasilitas, kapasitas maksimal tamu, jam check-in & check-out, alamat & tautan Google Maps, serta kebijakan menginap & pembatalan.
- **Kriteria Terima:**
  - Jika kategori tertentu (mis. `Kolam Renang`) tidak memiliki foto, tab kategori tersebut otomatis disembunyikan (tidak menampilkan galeri kosong canggung).

### C3. Cek Ketersediaan Villa (`/booking` & widget ketersediaan)
- **Konten:**
  - Kalender interaktif 2 bulan (desktop) / 1 bulan (mobile) untuk memilih tanggal **Check-in** dan **Check-out**.
  - Status visual jelas: Tersedia, Tidak Tersedia (sudah dipesan / diblokir), Tanggal Dipilih, serta penanda halus tanggal *Peak Season*.
  - Begitu rentang valid dipilih, tampilkan rincian harga per malam (Weekday / Weekend / Tanggal Khusus), total malam, **Total Biaya**, dan **Nominal DP Minimal**.
- **Kriteria Terima:**
  - Tidak memungkinkan memilih rentang yang melintasi tanggal tidak tersedia.
  - Tetap membolehkan tanggal `check_out` jatuh pada tanggal `check_in` tamu lain (karena interval `[check_in, check_out)`).

### C4. Formulir Pemesanan (`/booking`)
- **Input:**
  - Tanggal Check-in & Check-out (dari pemilih kalender)
  - Nama Lengkap (wajib)
  - Nomor WhatsApp (wajib, menerima `08...`, `+628...`, `628...`, dinormalisasi ke `628...`)
  - Email (opsional, divalidasi format jika diisi)
  - Jumlah Tamu (wajib, `1` s.d. `villa_settings.max_guests`)
  - Catatan / Permintaan Khusus (opsional, maks 500 karakter)
  - Persetujuan singkat kebijakan pemesanan (checkbox wajib)
- **Output Sukses:** Redirect ke halaman ringkasan/status pesanan (`/cek-pesanan?kode=...` dengan state sesi singkat atau tampilan konfirmasi langsung) menampilkan **Kode Booking** (`VPR-YYMM-XXXX`), batas waktu pembayaran (*countdown* 24 jam), ringkasan biaya & DP, info rekening, tombol unggah bukti transfer, dan tombol **Konfirmasi via WhatsApp**.
- **Kriteria Terima:**
  - Bila tanggal baru saja dipesan orang lain sepersekian detik sebelumnya, sistem menolak dengan pesan ramah Bahasa Indonesia (bukan error teknis Postgres) dan menyegarkan kalender.

### C5. Informasi Pembayaran & Unggah Bukti Transfer (terintegrasi di hasil booking & `/cek-pesanan`)
- **Konten:**
  - Rincian Total Biaya, Nominal DP minimal, Sisa Tagihan, dan tombol **Salin** untuk nomor rekening bank (nama bank, nomor rekening, atas nama) yang diambil dari `villa_settings`.
  - Formulir unggah bukti transfer: pilih jenis pembayaran (`DP` / `Pelunasan`, otomatis dipilih sesuai sisa), nominal transfer (terisi default sesuai DP/sisa), catatan singkat opsional (mis. nama pengirim/bank asal), unggah file gambar/PDF (`JPG`, `PNG`, `WEBP`, `PDF`, maks 5 MB).
  - Riwayat unggahan bukti pembayaran beserta status verifikasinya (`Menunggu Verifikasi`, `Terverifikasi`, `Ditolak` + alasan jika ditolak).
- **Kriteria Terima:**
  - Unggah bukti tersedia saat status `awaiting_payment`, `awaiting_confirmation`, atau `confirmed` (selama `remaining_amount > 0` untuk pelunasan).
  - Bukti yang diunggah hanya dapat dipratinjau melalui Signed URL berdurasi singkat.

### C6. Status Pemesanan (`/cek-pesanan`)
- **Alur:** Pelanggan memasukkan **Kode Booking** + **Nomor WhatsApp** -> sistem memverifikasi kecocokan di server -> menampilkan:
  - Badge status terkini + timeline progres (`Pesanan Dibuat` -> `Bukti Diunggah` -> `Dikonfirmasi` -> `Selesai`).
  - Rincian menginap, rincian harga/diskon/biaya tambahan, status pembayaran (`Belum Bayar` / `DP Masuk` / `Lunas`), timer batas bayar (jika `awaiting_payment`).
  - Seksi instruksi rekening + form unggah bukti (jika masih perlu bayar) + tombol **Hubungi Admin via WhatsApp**.
- **Kriteria Terima:**
  - Kombinasi kode/WA salah menampilkan pesan seragam `"Pesanan tidak ditemukan. Periksa kembali Kode Booking dan Nomor WhatsApp Anda."` tanpa membocorkan apakah kode tersebut ada.

---

## 4. Spesifikasi Fitur Pengelola (Admin — 7 Modul)

Seluruh halaman `/admin/*` (kecuali `/admin/login`) diproteksi autentikasi Supabase Auth + verifikasi keanggotaan `admin_users`.

### A1. Dashboard Admin (`/admin`)
- **KPI Cards (dengan `tabular-nums`):**
  1. **Total Pemesanan** (bulan ini & sepanjang waktu, status `confirmed` + `completed`).
  2. **Booking Hari Ini** (jumlah booking masuk hari ini + indikator apakah ada tamu *Check-in / Check-out* hari ini).
  3. **Reservasi Mendatang** (jumlah booking `confirmed` dengan `check_in >= hari ini`).
  4. **Menunggu Pembayaran / Verifikasi** (jumlah booking `awaiting_payment` + `awaiting_confirmation`, plus jumlah bukti transfer `pending_verification`).
  5. **Total Pendapatan** (kas terverifikasi bulan berjalan & total kumulatif).
- **Panel Aksi Cepat:** Daftar antrean bukti transfer menunggu verifikasi (klik langsung buka detail & pratinjau struk) + daftar 5 reservasi mendatang terdekat.

### A2. Manajemen Pemesanan (`/admin/pemesanan` & `/admin/pemesanan/[id]`)
- **Daftar Pemesanan:** Pencarian berdasarkan nama pelanggan, kode booking, atau nomor WA; filter status (`Semua`, `Menunggu Pembayaran`, `Menunggu Konfirmasi`, `Dikonfirmasi`, `Selesai`, `Dibatalkan`, `Kedaluwarsa`) dan rentang tanggal check-in; pagination.
- **Buat Pemesanan Manual (`+ Booking Manual`):** Untuk pesanan dari WhatsApp/walk-in; mendukung tanggal check-in/out, pilih pelanggan lama atau buat baru, kalkulasi harga otomatis + opsi **Diskon Negosiasi** (`discount_amount` + alasan) dan **Biaya Tambahan** (`extra_charge_amount` + catatan), serta opsi langsung tandai `confirmed` + catat DP awal.
- **Detail & Aksi Pesanan:**
  - Ubah status (`Konfirmasi Manual`, `Tandai Selesai`, `Batalkan` dengan alasan).
  - **Ubah Jadwal (*In-Place Reschedule*):** Pilih tanggal baru -> sistem cek bentrok (mengecualikan booking ini sendiri & cek `blocked_dates`), opsi hitung ulang tarif sesuai tanggal baru atau pertahankan tarif lama, dan tampilkan peringatan `Perlu Refund` bila pembayaran terverifikasi melebihi total baru.
  - **Edit Diskon & Biaya Tambahan:** Update `discount_amount`/`discount_reason` dan `extra_charge_amount`/`extra_charge_note` dengan kalkulasi ulang `total_amount` & `remaining_amount` otomatis.
  - Tombol **1-Klik WhatsApp Pelanggan** (template kontekstual sesuai status).

### A3. Manajemen Jadwal Villa (`/admin/jadwal`)
- **Kalender Bulanan Interaktif:** Menampilkan status setiap tanggal:
  - Tersedia (menampilkan tarif harian berlaku: weekday/weekend/special).
  - Dipesan (menampilkan potongan nama tamu & kode warna status: `awaiting_payment`, `awaiting_confirmation`, `confirmed`; klik membuka ringkasan & tautan ke detail booking).
  - Diblokir (`blocked_dates` dengan keterangan alasan).
  - Tanggal Khusus (`special_rates` dengan badge harga & label).
- **Aksi Langsung dari Kalender:**
  - Tambah / hapus rentang **Blokir Tanggal** (`blocked_dates` — gagal jika bertabrakan dengan booking aktif).
  - Tambah / ubah / hapus **Tarif Tanggal Khusus** (`special_rates`).

### A4. Manajemen Data Pelanggan (`/admin/pelanggan` & `/admin/pelanggan/[id]`)
- **Daftar Pelanggan:** Nama, Nomor WA (dengan tombol klik WA), Email, Alamat, Jumlah Booking, Total Belanja Terverifikasi; dilengkapi pencarian nama/WA.
- **Detail Pelanggan:** Edit nama, email, alamat, catatan internal pengelola, serta tabel riwayat seluruh pemesanan pelanggan tersebut.

### A5. Manajemen Pembayaran (`/admin/pembayaran`)
- **Buku Besar Pembayaran:** Filter berdasarkan status (`Menunggu Verifikasi`, `Terverifikasi`, `Ditolak`), tipe (`DP`, `Pelunasan`, `Tambahan`, `Refund`), metode pembayaran, dan rentang tanggal bayar.
- **Aksi Verifikasi & Pencatatan:**
  - Pratinjau bukti transfer (Signed URL) dengan aksi **Verifikasi** (bisa mengoreksi nominal & metode sebelum simpan) atau **Tolak** (wajib isi catatan penolakan).
  - Tambah pencatatan pembayaran manual (mis. tamu melunasi tunai/transfer saat check-in, bayar extra bed, atau pencatatan `refund`).

### A6. Laporan Pemesanan & Pendapatan (`/admin/laporan`)
- **Filter Periode:** Harian (pilih tanggal), Bulanan (pilih bulan & tahun), Tahunan (pilih tahun), atau Rentang Kustom (`dari` – `sampai`).
- **Metrik Laporan (Basis Akuntansi Jelas):**
  1. **Pendapatan Kas Diterima:** Total pembayaran terverifikasi (`dp + pelunasan + tambahan - refund`) berdasarkan `payment_date` dalam periode (basis kas — DP hangus dari pesanan batal tetap tercatat akurat; refund mengurangi kas pada tanggal refund).
  2. **Jumlah & Nilai Pemesanan:** Jumlah booking dan total nilai (`total_amount`) untuk booking `confirmed` + `completed` berdasarkan tanggal `check_in` dalam periode.
  3. **Tingkat Okupansi:** `(Jumlah malam terisi dari booking confirmed + completed yang beririsan dengan periode) / (Total malam dalam periode) × 100%`.
  4. **Sisa Piutang Aktif:** Total `remaining_amount` dari booking `confirmed` + `completed` dalam periode.
- **Tabel & Ekspor:**
  - Tabel rincian transaksi pembayaran & daftar pemesanan periode terkait.
  - Tombol **Cetak / Simpan PDF** (`window.print()` dengan stylesheet `@media print` A4 bersih tanpa sidebar/tombol navigasi).
  - Tombol **Ekspor Excel (`.xlsx`)** melalui `exceljs` (berisi sheet Ringkasan, Pemesanan, dan Pembayaran) + opsi **Ekspor CSV**.

### A7. Pengaturan Informasi Villa (`/admin/pengaturan`)
Disusun dalam tab yang rapi agar tidak membanjiri layar:
1. **Identitas & Deskripsi:** Nama villa, tagline, deskripsi singkat & lengkap, alamat, link Google Maps, kapasitas maksimal tamu, jumlah kamar tidur & kamar mandi.
2. **Tarif & Kebijakan:** Harga weekday, harga weekend, pemilihan hari malam weekend, persentase DP (`10–100%`), batas waktu hold pembayaran (jam), jam check-in, jam check-out, teks kebijakan pemesanan & pembatalan.
3. **Fasilitas:** CRUD daftar fasilitas (nama, ikon lucide, deskripsi singkat, flag `is_featured` untuk tampil di beranda, urutan tampilan, aktif/nonaktif).
4. **Galeri Foto:** Unggah foto ke bucket publik `villa-gallery`, pilih kategori ruangan, teks alt/caption, set **Foto Sampul Utama (`is_cover`)**, ubah urutan, dan hapus foto (sekaligus hapus objek Storage).
5. **Rekening & Kontak:** Nama bank, nomor rekening, nama pemilik rekening, catatan pembayaran opsional, nomor WhatsApp Admin (`628...`), email kontak opsional, dan Instagram opsional.

---

## 5. Template Click-to-WhatsApp (`wa.me`)

Dibangun oleh helper murni `src/lib/whatsapp.ts` tanpa biaya API:
- **Customer -> Admin (Konfirmasi Booking Baru):** menyertakan Kode Booking, Nama Tamu, Check-in → Check-out (jumlah malam), Jumlah Tamu, Total Biaya, Nominal DP, dan link halaman `/cek-pesanan`.
- **Customer -> Admin (Sudah Upload Bukti):** menyertakan Kode Booking, Nama Tamu, Jenis Pembayaran (DP/Pelunasan), dan Nominal.
- **Admin -> Customer:** 4 preset 1-klik:
  1. *Pengingat Pembayaran DP* (menyertakan kode booking, nominal DP, rekening, dan batas jam hold).
  2. *Konfirmasi Booking Diterima* (menyertakan tanggal check-in, jam check-in, alamat/link Maps, dan sisa pelunasan bila ada).
  3. *Pengingat Check-in H-1*.
  4. *Pemberitahuan Bukti Ditolak / Pembatalan* (menyertakan alasan dan link `/cek-pesanan`).
