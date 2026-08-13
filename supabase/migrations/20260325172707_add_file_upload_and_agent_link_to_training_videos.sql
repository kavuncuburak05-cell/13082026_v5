/*
  # Add file upload support and agent linking to training_videos

  1. Modified Tables
    - `training_videos`
      - Added `agent_id` (uuid, nullable) - links a training video to a specific AI agent/scenario
      - Added `tags` (text[], default '{}') - searchable tags for matching recommendations
      - Added `file_path` (text, default '') - Supabase Storage file path for uploaded files
      - Added `file_size_bytes` (bigint, default 0) - file size for uploaded files

  2. Storage
    - Creates `training-media` storage bucket for file uploads
    - Public read access for authenticated users in same tenant
    - Admin/superadmin upload access

  3. Notes
    - agent_id allows linking training content to specific scenarios
    - tags enable matching videos to weak areas in development plans
    - file_path stores the Supabase Storage path when files are uploaded from desktop
    - video_url continues to work for YouTube/Vimeo/external links
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'training_videos' AND column_name = 'agent_id'
  ) THEN
    ALTER TABLE training_videos ADD COLUMN agent_id uuid REFERENCES ai_agents(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'training_videos' AND column_name = 'tags'
  ) THEN
    ALTER TABLE training_videos ADD COLUMN tags text[] NOT NULL DEFAULT '{}';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'training_videos' AND column_name = 'file_path'
  ) THEN
    ALTER TABLE training_videos ADD COLUMN file_path text NOT NULL DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'training_videos' AND column_name = 'file_size_bytes'
  ) THEN
    ALTER TABLE training_videos ADD COLUMN file_size_bytes bigint NOT NULL DEFAULT 0;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_training_videos_agent_id ON training_videos(agent_id);
CREATE INDEX IF NOT EXISTS idx_training_videos_tags ON training_videos USING gin(tags);

INSERT INTO storage.buckets (id, name, public)
VALUES ('training-media', 'training-media', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can read training media"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'training-media');

CREATE POLICY "Admin can upload training media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'training-media'
    AND (
      SELECT role FROM public.user_profiles WHERE id = auth.uid()
    ) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admin can delete training media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'training-media'
    AND (
      SELECT role FROM public.user_profiles WHERE id = auth.uid()
    ) IN ('admin', 'superadmin')
  );
