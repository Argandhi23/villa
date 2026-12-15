-- =============================================================================
-- Migration 14: Update Official Villa Pondok Rumi Motto / Tagline
-- Revisi Manajemen: "Keindahan Alam, Kenyamanan Menginap."
-- =============================================================================

UPDATE public.villa_settings
SET tagline = 'Keindahan Alam, Kenyamanan Menginap.'
WHERE id = 1;
