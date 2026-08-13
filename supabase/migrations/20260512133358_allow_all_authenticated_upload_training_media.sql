/*
  # Allow all authenticated users to upload training media

  1. Changes
    - Drop existing admin-only INSERT policy on training-media bucket
    - Create new INSERT policy allowing all authenticated users to upload
    - Add UPDATE policy for training-media bucket for authenticated users
    - Drop existing admin-only DELETE policy and recreate for all authenticated users

  2. Security
    - All authenticated users can now upload, update and delete files in training-media bucket
    - Public read access remains unchanged

  3. Notes
    - Previously only admin/superadmin could upload, causing "upload failed" errors for regular users
*/

-- Drop restrictive admin-only upload policy
DROP POLICY IF EXISTS "Admin can upload training media" ON storage.objects;

-- Allow all authenticated users to upload training media
CREATE POLICY "Authenticated users can upload training media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'training-media');

-- Allow all authenticated users to update training media
CREATE POLICY "Authenticated users can update training media"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'training-media')
  WITH CHECK (bucket_id = 'training-media');

-- Drop restrictive admin-only delete policy
DROP POLICY IF EXISTS "Admin can delete training media" ON storage.objects;

-- Allow all authenticated users to delete training media
CREATE POLICY "Authenticated users can delete training media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'training-media');
