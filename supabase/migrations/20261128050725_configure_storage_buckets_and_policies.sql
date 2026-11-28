-- =============================================================================
-- Migration 4: Storage Buckets (villa-gallery & payment-proofs) and RLS Policies
-- Project: Villa Pondok Rummi
-- =============================================================================

-- 1. Public bucket: villa-gallery (publicly readable by URL; Admin-only listing & mutations)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'villa-gallery',
  'villa-gallery',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Private bucket: payment-proofs (max 5 MB, JPG/PNG/WEBP/PDF, ZERO anon policies)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Storage Policies: villa-gallery
--    Public URL reads are natively served via bucket.public = true without broad anon listing.
--    Admin gets complete SELECT + INSERT + UPDATE + DELETE so upsert & management work reliably.
CREATE POLICY "admin_select_villa_gallery_objects"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'villa-gallery'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "admin_insert_villa_gallery_objects"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'villa-gallery'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "admin_update_villa_gallery_objects"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'villa-gallery'
    AND (SELECT private.is_admin())
  )
  WITH CHECK (
    bucket_id = 'villa-gallery'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "admin_delete_villa_gallery_objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'villa-gallery'
    AND (SELECT private.is_admin())
  );

-- 4. Storage Policies: payment-proofs
--    STRICTLY ZERO anon policies. Guest uploads & Signed URLs run via server-only admin client.
--    Admin gets complete SELECT + INSERT + UPDATE + DELETE.
CREATE POLICY "admin_select_payment_proofs_objects"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "admin_insert_payment_proofs_objects"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "admin_update_payment_proofs_objects"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (SELECT private.is_admin())
  )
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "admin_delete_payment_proofs_objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (SELECT private.is_admin())
  );
