-- =========================================================
-- SAVATAR COMPLETE SETUP - COPY THIS ENTIRE FILE TO SUPABASE
-- =========================================================
--
-- INSTRUCTIONS:
-- 1. Go to: https://supabase.com/dashboard/project/kesyjevgosbeixazakbw
-- 2. Click: SQL Editor (left menu)
-- 3. Click: New Query
-- 4. Copy-paste this ENTIRE file
-- 5. Click: Run (or press Ctrl+Enter)
-- 6. Refresh browser (Ctrl+F5)
-- 7. Test: Savatar → Create Video
--
-- =========================================================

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
  elai_video_id text,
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

-- Add Elai.io API key column to tenants
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS elai_api_key text;

-- Add comment
COMMENT ON COLUMN tenants.elai_api_key IS 'Elai.io API key for AI video generation';

-- Store API key for all tenants
UPDATE tenants
SET elai_api_key = 'hIRcDhi3Eh2L9s5k1rtEiV7bx0TAXucE'
WHERE elai_api_key IS NULL OR elai_api_key = '';

-- =========================================================
-- VERIFICATION (Optional - run separately if needed)
-- =========================================================

-- Check if table exists
SELECT
  CASE
    WHEN EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_name = 'savatar_videos'
    )
    THEN '✅ savatar_videos table exists'
    ELSE '❌ Table not found'
  END as table_status;

-- Check if API key is set
SELECT
  COUNT(*) as tenants_with_api_key,
  CASE
    WHEN COUNT(*) > 0
    THEN '✅ Elai.io API key configured'
    ELSE '❌ No API key'
  END as api_key_status
FROM tenants
WHERE elai_api_key = 'hIRcDhi3Eh2L9s5k1rtEiV7bx0TAXucE';

-- =========================================================
-- SUCCESS!
-- Now refresh your browser (Ctrl+F5) and test Savatar!
-- =========================================================
