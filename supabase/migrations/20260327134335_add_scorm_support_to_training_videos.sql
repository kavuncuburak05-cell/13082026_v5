/*
  # Add SCORM package support to training_videos

  1. Modified Tables
    - `training_videos`
      - Added `scorm_entry_file` (text, default '') - path to the entry HTML file inside SCORM package (e.g., 'shared/index.html')
      - Added `scorm_status` (text, default '') - processing status: '', 'processing', 'ready', 'error'

  2. Storage
    - Creates `scorm-packages` storage bucket for SCORM ZIP uploads
    - Public read access for authenticated users
    - Admin/superadmin upload and delete access

  3. Notes
    - SCORM packages are ZIP files containing HTML/JS/CSS content
    - The media_type 'scorm' is used to identify SCORM content
    - An edge function will unzip the package and serve files from storage
    - The entry file (typically shared/index.html) is rendered in an iframe
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'training_videos' AND column_name = 'scorm_entry_file'
  ) THEN
    ALTER TABLE training_videos ADD COLUMN scorm_entry_file text NOT NULL DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'training_videos' AND column_name = 'scorm_status'
  ) THEN
    ALTER TABLE training_videos ADD COLUMN scorm_status text NOT NULL DEFAULT '';
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('scorm-packages', 'scorm-packages', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE policyname = 'Authenticated users can read scorm packages'
    AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Authenticated users can read scorm packages"
      ON storage.objects
      FOR SELECT
      TO authenticated
      USING (bucket_id = 'scorm-packages');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE policyname = 'Admin can upload scorm packages'
    AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Admin can upload scorm packages"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'scorm-packages'
        AND (
          SELECT role FROM public.user_profiles WHERE id = auth.uid()
        ) IN ('admin', 'superadmin')
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE policyname = 'Admin can delete scorm packages'
    AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Admin can delete scorm packages"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'scorm-packages'
        AND (
          SELECT role FROM public.user_profiles WHERE id = auth.uid()
        ) IN ('admin', 'superadmin')
      );
  END IF;
END $$;
