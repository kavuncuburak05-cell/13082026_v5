/*
  # Migrate from Elai/HeyGen to Colossyan API

  1. Changes
    - Rename heygen_api_key to colossyan_api_key in tenants table (if exists)
    - Rename elai_video_id to colossyan_job_id in savatar_videos table
    - Add colossyan_video_id column for storing the final video ID
    - Update column comments to reflect Colossyan usage
    - Update indexes

  2. Security
    - No RLS changes needed
    - All existing policies remain valid

  3. Data Safety
    - Using conditional checks with DO blocks for safe renaming
    - Adding new column with IF NOT EXISTS
*/

-- Rename HeyGen API key to Colossyan API key in tenants table (if column exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'heygen_api_key'
  ) THEN
    ALTER TABLE tenants RENAME COLUMN heygen_api_key TO colossyan_api_key;
  END IF;
END $$;

-- Ensure colossyan_api_key column exists
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS colossyan_api_key text;
COMMENT ON COLUMN tenants.colossyan_api_key IS 'Colossyan API key for AI video generation';

-- Rename elai_video_id to colossyan_job_id in savatar_videos table
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'savatar_videos' AND column_name = 'elai_video_id'
  ) THEN
    ALTER TABLE savatar_videos RENAME COLUMN elai_video_id TO colossyan_job_id;
  END IF;
END $$;

-- Ensure colossyan_job_id exists
ALTER TABLE savatar_videos ADD COLUMN IF NOT EXISTS colossyan_job_id text;
COMMENT ON COLUMN savatar_videos.colossyan_job_id IS 'Colossyan video generation job ID';

-- Add colossyan_video_id column for storing the final video ID
ALTER TABLE savatar_videos ADD COLUMN IF NOT EXISTS colossyan_video_id text;
COMMENT ON COLUMN savatar_videos.colossyan_video_id IS 'Colossyan final video ID after job completion';

-- Update indexes
DROP INDEX IF EXISTS idx_savatar_videos_heygen_video_id;
DROP INDEX IF EXISTS idx_savatar_videos_elai_video_id;
CREATE INDEX IF NOT EXISTS idx_savatar_videos_colossyan_job_id ON savatar_videos(colossyan_job_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_colossyan_video_id ON savatar_videos(colossyan_video_id);
