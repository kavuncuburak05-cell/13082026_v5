-- ===============================================
-- SAVATAR ELAI.IO COMPLETE SETUP
-- Run this ENTIRE file in Supabase SQL Editor
-- ===============================================

-- STEP 1: Create savatar_videos table
-- ===============================================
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

-- Drop existing policies if they exist (to avoid errors on re-run)
DROP POLICY IF EXISTS "Users can view own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Users can create own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Users can update own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Users can delete own videos" ON savatar_videos;
DROP POLICY IF EXISTS "Admins can view tenant videos" ON savatar_videos;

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

-- STEP 2: Add Elai.io API key column to tenants
-- ===============================================
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS elai_api_key text;

-- Add comment for documentation
COMMENT ON COLUMN tenants.elai_api_key IS 'Elai.io API key for AI video generation';

-- STEP 3: Store Elai.io API key for ALL tenants
-- ===============================================
UPDATE tenants
SET elai_api_key = 'hIRcDhi3Eh2L9s5k1rtEiV7bx0TAXucE'
WHERE elai_api_key IS NULL OR elai_api_key = '';

-- STEP 4: Verification queries
-- ===============================================
-- Verify savatar_videos table exists
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'savatar_videos'
  ) THEN
    RAISE NOTICE '✅ savatar_videos table created successfully';
  ELSE
    RAISE EXCEPTION '❌ savatar_videos table creation failed';
  END IF;
END $$;

-- Verify elai_api_key column exists
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_name = 'tenants'
    AND column_name = 'elai_api_key'
  ) THEN
    RAISE NOTICE '✅ elai_api_key column added successfully';
  ELSE
    RAISE EXCEPTION '❌ elai_api_key column creation failed';
  END IF;
END $$;

-- Verify API key is set
DO $$
DECLARE
  key_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO key_count
  FROM tenants
  WHERE elai_api_key = 'hIRcDhi3Eh2L9s5k1rtEiV7bx0TAXucE';

  IF key_count > 0 THEN
    RAISE NOTICE '✅ Elai.io API key stored for % tenant(s)', key_count;
  ELSE
    RAISE EXCEPTION '❌ Elai.io API key not stored';
  END IF;
END $$;

-- Final success message
DO $$
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE '🎉 SAVATAR SETUP COMPLETE!';
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ savatar_videos table created';
  RAISE NOTICE '✅ RLS policies enabled';
  RAISE NOTICE '✅ Indexes created';
  RAISE NOTICE '✅ Elai.io API key stored';
  RAISE NOTICE '';
  RAISE NOTICE '🚀 Next Steps:';
  RAISE NOTICE '1. Refresh your browser (Ctrl+F5)';
  RAISE NOTICE '2. Go to Savatar → Create Video';
  RAISE NOTICE '3. Create your first AI video!';
  RAISE NOTICE '========================================';
END $$;
