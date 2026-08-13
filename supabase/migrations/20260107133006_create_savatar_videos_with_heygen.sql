/*
  # Create Savatar Videos System with HeyGen Integration

  1. New Tables
    - `savatar_videos`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `user_id` (uuid, foreign key to auth.users)
      - `video_title` (text)
      - `avatar_id` (text)
      - `avatar_name` (text)
      - `language` (text, default 'en')
      - `script` (text)
      - `quality` (text, default 'HD')
      - `background` (text, nullable)
      - `video_url` (text, nullable)
      - `thumbnail_url` (text, nullable)
      - `heygen_video_id` (text, nullable) - HeyGen video identifier
      - `status` (text, draft/processing/completed/failed)
      - `duration` (integer, default 0)
      - `file_size` (bigint, nullable)
      - `error_message` (text, nullable)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `savatar_videos` table
    - Add policy for users to view own videos
    - Add policy for users to create own videos
    - Add policy for users to update own videos
    - Add policy for users to delete own videos
    - Add policy for admins to view tenant videos

  3. Indexes
    - Add index on tenant_id for performance
    - Add index on user_id for performance
    - Add index on status for filtering
    - Add index on created_at for sorting
    - Add index on heygen_video_id for status checks

  4. Triggers
    - Auto-update updated_at timestamp on record update

  5. Tenant Configuration
    - Add heygen_api_key column to tenants table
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
  heygen_video_id text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processing', 'completed', 'failed')),
  duration integer DEFAULT 0,
  file_size bigint,
  error_message text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create performance indexes
CREATE INDEX IF NOT EXISTS idx_savatar_videos_tenant_id ON savatar_videos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_user_id ON savatar_videos(user_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_status ON savatar_videos(status);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_created_at ON savatar_videos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_heygen_video_id ON savatar_videos(heygen_video_id);

-- Enable Row Level Security
ALTER TABLE savatar_videos ENABLE ROW LEVEL SECURITY;

-- Drop existing policies (if any)
DROP POLICY IF EXISTS "Users can view own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Users can create own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Users can update own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Users can delete own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Admins can view tenant videos" ON savatar_videos;

-- Create RLS policies
CREATE POLICY "Users can view own videos"
  ON savatar_videos FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own videos"
  ON savatar_videos FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own videos"
  ON savatar_videos FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own videos"
  ON savatar_videos FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view tenant videos"
  ON savatar_videos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = savatar_videos.tenant_id
      AND user_profiles.role IN ('admin', 'superadmin')
    )
  );

-- Create trigger function for updated_at
CREATE OR REPLACE FUNCTION update_savatar_videos_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS update_savatar_videos_updated_at_trigger ON savatar_videos;
CREATE TRIGGER update_savatar_videos_updated_at_trigger
  BEFORE UPDATE ON savatar_videos
  FOR EACH ROW
  EXECUTE FUNCTION update_savatar_videos_updated_at();

-- Add HeyGen API key column to tenants
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS heygen_api_key text;

-- Add comment
COMMENT ON COLUMN tenants.heygen_api_key IS 'HeyGen API key for AI video generation';
