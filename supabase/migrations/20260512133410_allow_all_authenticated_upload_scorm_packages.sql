/*
  # Allow all authenticated users to upload SCORM packages

  1. Changes
    - Drop existing admin-only INSERT policy on scorm-packages bucket
    - Create new INSERT policy allowing all authenticated users to upload
    - Add UPDATE policy for scorm-packages bucket
    - Drop existing admin-only DELETE policy and recreate for all authenticated users

  2. Security
    - All authenticated users can now upload, update and delete files in scorm-packages bucket

  3. Notes
    - Previously only admin/superadmin could upload SCORM packages
*/

-- Drop restrictive admin-only upload policy
DROP POLICY IF EXISTS "Admin can upload scorm packages" ON storage.objects;

-- Allow all authenticated users to upload scorm packages
CREATE POLICY "Authenticated users can upload scorm packages"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'scorm-packages');

-- Allow all authenticated users to update scorm packages
CREATE POLICY "Authenticated users can update scorm packages"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'scorm-packages')
  WITH CHECK (bucket_id = 'scorm-packages');

-- Drop restrictive admin-only delete policy
DROP POLICY IF EXISTS "Admin can delete scorm packages" ON storage.objects;

-- Allow all authenticated users to delete scorm packages
CREATE POLICY "Authenticated users can delete scorm packages"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'scorm-packages');
