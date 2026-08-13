/*
  # Add Visual Certificate Support

  1. Modified Tables
    - `roleplay_certificates`
      - `certificate_type` (text): 'session', 'custom', or 'uploaded'
      - `template_id` (text): visual template identifier
      - `image_url` (text): URL of generated/uploaded certificate image
      - `recipient_name` (text): full name shown on the certificate
      - `recipient_title` (text): optional title/position
      - `description` (text): custom description text
      - `issuer_name` (text): issuer name
      - `issuer_title` (text): issuer title
      - session_id and assignment_id made nullable for custom certificates

  2. Storage
    - Create 'certificates' bucket for certificate images

  3. Security
    - Storage policies for upload/read/delete
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'certificate_type'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN certificate_type text NOT NULL DEFAULT 'session';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'template_id'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN template_id text DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'image_url'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN image_url text DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'recipient_name'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN recipient_name text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'recipient_title'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN recipient_title text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'description'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN description text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'issuer_name'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN issuer_name text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_certificates' AND column_name = 'issuer_title'
  ) THEN
    ALTER TABLE roleplay_certificates ADD COLUMN issuer_title text DEFAULT '';
  END IF;
END $$;

ALTER TABLE roleplay_certificates ALTER COLUMN session_id DROP NOT NULL;
ALTER TABLE roleplay_certificates ALTER COLUMN assignment_id DROP NOT NULL;

INSERT INTO storage.buckets (id, name, public)
VALUES ('certificates', 'certificates', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can upload certificates' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Authenticated users can upload certificates"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'certificates');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Anyone can view certificates' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Anyone can view certificates"
      ON storage.objects FOR SELECT
      TO public
      USING (bucket_id = 'certificates');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can delete own certificates' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Authenticated users can delete own certificates"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (bucket_id = 'certificates');
  END IF;
END $$;