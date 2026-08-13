/*
  # Add Elai.io Video ID to savatar_videos
  
  1. Changes
    - Add elai_video_id column to savatar_videos table
    - This stores the video ID returned from Elai.io API
    - Used for checking video status and retrieving final video URL
  
  2. Notes
    - Column is nullable as it's only set after successful API call
    - Indexed for faster lookups when checking video status
*/

-- Add elai_video_id column
ALTER TABLE savatar_videos ADD COLUMN IF NOT EXISTS elai_video_id text;

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_savatar_videos_elai_video_id ON savatar_videos(elai_video_id);

-- Add comment
COMMENT ON COLUMN savatar_videos.elai_video_id IS 'Video ID returned from Elai.io API for tracking video status';
