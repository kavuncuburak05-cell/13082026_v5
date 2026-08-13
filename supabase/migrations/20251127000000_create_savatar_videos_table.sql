/*
  # Create Savatar Videos Table

  1. New Tables
    - `savatar_videos`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `user_id` (uuid, foreign key to auth.users)
      - `video_title` (text, video title)
      - `avatar_id` (text, avatar identifier)
      - `avatar_name` (text, avatar display name)
      - `language` (text, video language code)
      - `script` (text, video script/content)
      - `quality` (text, video quality setting)
      - `background` (text, background style)
      - `video_url` (text, generated video URL, nullable)
      - `thumbnail_url` (text, video thumbnail URL, nullable)
      - `status` (text, processing status: draft, processing, completed, failed)
      - `duration` (integer, estimated duration in seconds)
      - `file_size` (bigint, file size in bytes, nullable)
      - `error_message` (text, error details if failed, nullable)
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())

  2. Security
    - Enable RLS on `savatar_videos` table
    - Add policy for users to manage their own videos
    - Add policy for admins to view all tenant videos
    - Add indexes for performance

  3. Features
    - Users can create, view, update, and delete their own videos
    - Admins can view all videos in their tenant
    - Automatic timestamp updates
    - Status tracking for video generation pipeline
*/

-- Create savatar_videos table
CREATE TABLE IF NOT EXISTS savatar_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  video_title text NOT NULL,
  avatar_id text NOT NULL,
  avatar_name text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  script text NOT NULL,
  quality text NOT NULL DEFAULT 'HD',
  background text DEFAULT 'gradient-blue',
  video_url text,
  thumbnail_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processing', 'completed', 'failed')),
  duration integer DEFAULT 0,
  file_size bigint,
  error_message text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_savatar_videos_tenant_id ON savatar_videos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_user_id ON savatar_videos(user_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_status ON savatar_videos(status);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_created_at ON savatar_videos(created_at DESC);

-- Enable RLS
ALTER TABLE savatar_videos ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own videos
CREATE POLICY "Users can view own videos"
  ON savatar_videos
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own videos
CREATE POLICY "Users can create own videos"
  ON savatar_videos
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own videos
CREATE POLICY "Users can update own videos"
  ON savatar_videos
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own videos
CREATE POLICY "Users can delete own videos"
  ON savatar_videos
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Admins can view all videos in their tenant
CREATE POLICY "Admins can view tenant videos"
  ON savatar_videos
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = savatar_videos.tenant_id
      AND user_profiles.role IN ('admin', 'superadmin')
    )
  );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_savatar_videos_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
DROP TRIGGER IF EXISTS update_savatar_videos_updated_at_trigger ON savatar_videos;
CREATE TRIGGER update_savatar_videos_updated_at_trigger
  BEFORE UPDATE ON savatar_videos
  FOR EACH ROW
  EXECUTE FUNCTION update_savatar_videos_updated_at();
