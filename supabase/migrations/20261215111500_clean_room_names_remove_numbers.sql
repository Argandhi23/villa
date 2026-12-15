-- =============================================================================
-- Migration 15: Clean Public Room Type Names & Descriptions (Remove Room Numbers)
-- Menjaga tarif per malam & inventaris 17 unit fisik (room_units) tetap utuh,
-- sementara nama & deskripsi publik tipe kamar dibuat bersih tanpa daftar "No.".
-- =============================================================================

UPDATE public.rooms
SET
  name = v.name,
  short_description = v.short_description,
  description = v.description
FROM (
  VALUES
    (
      'kamar-standard',
      'Kamar Standard',
      'Kamar nyaman di pinggir telaga dengan view Telaga Sarangan, Wi-Fi, televisi, free drink, wastafel bercermin, dan kamar mandi dalam air hangat.',
      'Pilihan hemat yang nyaman untuk beristirahat tenang di pinggir Telaga Sarangan. Dilengkapi kasur nyaman, meja kecil, Wi-Fi, televisi, free drink, handuk bersih, serta kamar mandi dalam lengkap dengan wastafel + cermin, shower, air hangat, toilet duduk, dan view telaga.'
    ),
    (
      'kamar-superior',
      'Kamar Superior',
      'Kamar bernuansa hangat dengan view Telaga Sarangan, meja dan kursi, meja rias + cermin, free drink, dan kamar mandi dalam air hangat.',
      'Menghadirkan interior modern bernuansa hangat di kawasan Telaga Sarangan. Dilengkapi kasur nyaman, meja dan kursi, meja rias + cermin, Wi-Fi, televisi, free drink, handuk bersih, kamar mandi dalam berair hangat, serta view Telaga Sarangan yang menyejukkan.'
    ),
    (
      'kamar-deluxe',
      'Kamar Deluxe',
      'Kamar lebih lega dengan sofa santai, meja rias dan cermin, Wi-Fi, televisi, serta kamar mandi dalam shower air hangat dan toilet duduk.',
      'Dirancang lebih lapang untuk kenyamanan ekstra selama berlibur di kawasan Telaga Sarangan. Dilengkapi kasur nyaman, sofa santai, meja rias dan cermin, Wi-Fi, televisi, handuk bersih, serta kamar mandi dalam lengkap dengan shower, air hangat, dan toilet duduk.'
    ),
    (
      'kamar-executive',
      'Kamar Executive',
      'Kamar modern lengkap dengan meja rias dan cermin, kursi, free drink, wastafel, serta kamar mandi dalam shower air hangat.',
      'Memadukan interior modern dan kenyamanan menyeluruh untuk istirahat yang berkualitas. Dilengkapi kasur nyaman, meja rias dan cermin, kursi, Wi-Fi, televisi, free drink, wastafel, handuk bersih, serta kamar mandi dalam dengan shower, air hangat, dan WC duduk.'
    ),
    (
      'kamar-suite-view',
      'Kamar Suite View',
      'Kamar lega dengan sofa, meja, dan balkon menghadap panorama Telaga Sarangan, lengkap dengan free drink dan air hangat.',
      'Pilihan ideal untuk tamu yang menginginkan ruang bersantai lebih luas dengan balkon menghadap langsung panorama Telaga Sarangan. Dilengkapi kasur nyaman, sofa, meja, meja rias dan cermin, Wi-Fi, televisi, free drink, serta kamar mandi dalam lengkap dengan shower, air hangat, dan WC duduk.'
    ),
    (
      'kamar-premier-view',
      'Kamar Premier View',
      'Unit eksklusif dengan tempat tidur ukuran besar, privat balkon menghadap langsung panorama Telaga Sarangan, free drink & snack, dan air hangat.',
      'Pengalaman menginap paling istimewa di Villa Pondok Rumi. Menampilkan tempat tidur ukuran besar yang empuk, privat balkon yang langsung membuka ke panorama Telaga Sarangan, meja rias dan cermin, kursi, Wi-Fi, televisi, free drink & snack lengkap dengan gelas dan cangkir, handuk bersih, serta kamar mandi dalam berair hangat dan WC duduk.'
    )
) AS v (slug, name, short_description, description)
WHERE public.rooms.slug = v.slug;

UPDATE public.villa_settings
SET full_description = E'Villa Pondok Rumi adalah pilihan penginapan yang bersih, rapi, dan hangat di pinggir Telaga Sarangan bagi wisatawan keluarga, pasangan, maupun perjalanan kerja.\n\nTersedia 6 pilihan tipe kamar dengan total 17 unit kamar sesuai kebutuhan dan anggaran Anda—mulai dari Kamar Standard (Rp 200.000/malam), Kamar Superior (Rp 225.000/malam), Kamar Deluxe (Rp 250.000/malam), Kamar Executive (Rp 275.000/malam), hingga Kamar Suite View (Rp 300.000/malam) dan Kamar Premier View (Rp 350.000/malam) dengan balkon menghadap langsung panorama Telaga Sarangan.\n\nSetiap pemesanan diproses transparan secara daring dengan rincian biaya per malam yang jelas, kalender ketersediaan real-time per tipe kamar, serta konfirmasi langsung bersama pengelola.'
WHERE id = 1;

UPDATE public.villa_facilities
SET description = 'Tersedia free drink di tipe Standard, Superior, Executive, dan Suite View, serta free drink & snack lengkap dengan gelas dan cangkir di tipe Premier View.'
WHERE name = 'Free Drink & Snack';
