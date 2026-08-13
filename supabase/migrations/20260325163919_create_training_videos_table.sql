/*
  # Create training_videos table

  1. New Tables
    - `training_videos`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `title` (text, video title)
      - `description` (text, video description)
      - `video_url` (text, URL or storage path of the video)
      - `thumbnail_url` (text, optional thumbnail image URL)
      - `category` (text, category/tag for the video)
      - `duration_seconds` (integer, video duration)
      - `uploaded_by` (uuid, references auth.users)
      - `is_active` (boolean, whether the video is active/visible)
      - `sort_order` (integer, display order)
      - `created_at` (timestamptz, creation timestamp)
      - `updated_at` (timestamptz, last update timestamp)

  2. Security
    - Enable RLS on `training_videos` table
    - Authenticated tenant users can view active videos in their tenant
    - Admin/superadmin users can manage (insert, update, delete) videos in their tenant

  3. Notes
    - This table stores training video references for the SaiPlay simulation module
    - Videos will be linked to AI analysis results in future iterations for recommendations
*/

CREATE TABLE IF NOT EXISTS training_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  video_url text NOT NULL DEFAULT '',
  thumbnail_url text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  duration_seconds integer NOT NULL DEFAULT 0,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE training_videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant users can view active training videos"
  ON training_videos
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admin can insert training videos"
  ON training_videos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND (
      SELECT role FROM user_profiles WHERE id = auth.uid()
    ) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admin can update training videos"
  ON training_videos
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND (
      SELECT role FROM user_profiles WHERE id = auth.uid()
    ) IN ('admin', 'superadmin')
  )
  WITH CHECK (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND (
      SELECT role FROM user_profiles WHERE id = auth.uid()
    ) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admin can delete training videos"
  ON training_videos
  FOR DELETE
  TO authenticated
  USING (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND (
      SELECT role FROM user_profiles WHERE id = auth.uid()
    ) IN ('admin', 'superadmin')
  );

CREATE INDEX IF NOT EXISTS idx_training_videos_tenant_id ON training_videos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_training_videos_category ON training_videos(category);
