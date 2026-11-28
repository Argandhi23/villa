-- =============================================================================
-- Migration 6: Initial Seed Data (Bahasa Indonesia Realistis)
--              - villa_settings (singleton id = 1)
--              - villa_facilities (8 fasilitas awal, 6 is_featured = true)
-- Project: Villa Pondok Rummi
-- =============================================================================

INSERT INTO public.villa_settings (
  id,
  name,
  tagline,
  short_description,
  full_description,
  address,
  maps_url,
  max_guests,
  bedrooms,
  bathrooms,
  check_in_time,
  check_out_time,
  timezone,
  weekday_price,
  weekend_price,
  weekend_nights,
  dp_percentage,
  hold_hours,
  max_nights_online,
  bank_name,
  bank_account_number,
  bank_account_holder,
  payment_notes,
  whatsapp_number,
  contact_email,
  instagram_handle,
  booking_policy,
  cancellation_policy
)
VALUES (
  1,
  'Villa Pondok Rummi',
  'Ketenangan tropis privat untuk berkumpul bersama keluarga dan sahabat.',
  'Satu unit villa utuh privat berkapasitas hingga 10 tamu dengan 3 kamar tidur ber-AC, kolam renang pribadi, ruang keluarga luas, dapur lengkap, dan taman asri.',
  E'Villa Pondok Rummi dirancang sebagai ruang singgah yang hangat, tenang, dan sepenuhnya privat untuk keluarga maupun rombongan sahabat. Seluruh area villa disewakan secara eksklusif untuk satu rombongan dalam satu waktu sehingga Anda dapat menikmati suasana tanpa gangguan.\n\nNikmati pagi yang sejuk di tepi kolam renang pribadi, memasak bersama di dapur lengkap, serta bersantai di ruang keluarga terbuka yang menghadap taman hijau. Seluruh detail dipersiapkan dengan rapi agar waktu istirahat dan kebersamaan Anda terasa seperti di rumah sendiri.',
  'Jl. Pondok Rummi Asri No. 18, Cisarua, Kabupaten Bogor, Jawa Barat 16750',
  'https://maps.google.com/?q=Cisarua+Bogor+Jawa+Barat',
  10,
  3,
  3,
  '14:00',
  '12:00',
  'Asia/Jakarta',
  1750000,
  2250000,
  '{5,6}',
  50,
  24,
  30,
  'BCA',
  '1234567890',
  'Pengelola Villa Pondok Rummi',
  'Cantumkan Kode Booking pada berita transfer, lalu unggah bukti transfer melalui halaman Cek Pesanan agar jadwal segera terkonfirmasi.',
  '6281234567890',
  'halo@pondokrummi.id',
  '@villapondokrummi',
  E'1. Check-in mulai pukul 14:00 WIB dan check-out paling lambat pukul 12:00 WIB.\n2. Kapasitas maksimal 10 tamu untuk kenyamanan bersama.\n3. Pemesanan akan ditahan selama 24 jam sambil menunggu pembayaran DP minimal 50% dan unggahan bukti transfer.\n4. Pelunasan sisa tagihan dilakukan paling lambat saat check-in.\n5. Mohon menjaga kebersihan, ketenangan lingkungan sekitar di atas pukul 22:00 WIB, serta merawat seluruh fasilitas villa.',
  E'1. Perubahan jadwal (reschedule) dapat diajukan maksimal H-7 sebelum tanggal check-in dengan menyesuaikan ketersediaan kalender dan selisih tarif bila ada.\n2. Pembatalan pemesanan setelah DP terverifikasi bersifat hangus, namun pengelola dapat membantu penjadwalan ulang sesuai kesepakatan.\n3. Untuk permintaan perubahan jadwal atau informasi lebih lanjut, silakan hubungi pengelola melalui WhatsApp.'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.villa_facilities (
  name,
  description,
  icon_name,
  is_featured,
  sort_order,
  is_active
)
SELECT
  v.name,
  v.description,
  v.icon_name,
  v.is_featured,
  v.sort_order,
  true
FROM (
  VALUES
    (
      'Kolam Renang Privat',
      'Kolam renang pribadi bersih yang terhubung langsung dengan teras santai dan taman tropis.',
      'waves',
      true,
      1
    ),
    (
      '3 Kamar Tidur Ber-AC',
      'Tiga kamar tidur nyaman berpendingin udara dengan seprai katun lembut untuk hingga 10 tamu.',
      'bed-double',
      true,
      2
    ),
    (
      'Ruang Keluarga Luas',
      'Area berkumpul terbuka yang hangat dengan sofa nyaman dan televisi pintar untuk waktu santai bersama.',
      'sofa',
      true,
      3
    ),
    (
      'Dapur Lengkap & Ruang Makan',
      'Dilengkapi kompor, kulkas, peralatan masak, dispenser air minum, serta meja makan keluarga.',
      'utensils-crossed',
      true,
      4
    ),
    (
      'Wi-Fi Cepat',
      'Koneksi internet nirkabel yang stabil di seluruh area dalam ruangan maupun teras villa.',
      'wifi',
      true,
      5
    ),
    (
      'Area BBQ & Taman Asri',
      'Taman teduh dengan peralatan panggang untuk santap malam hangat bersama keluarga dan sahabat.',
      'flame',
      true,
      6
    ),
    (
      'Parkir Pribadi 3 Mobil',
      'Area parkir privat di dalam pagar villa yang aman dan muat hingga tiga kendaraan roda empat.',
      'car',
      false,
      7
    ),
    (
      'Water Heater di Kamar Mandi',
      'Tiga kamar mandi bersih dilengkapi pemanas air dan handuk segar untuk kenyamanan menginap.',
      'bath',
      false,
      8
    )
) AS v(name, description, icon_name, is_featured, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.villa_facilities
);
