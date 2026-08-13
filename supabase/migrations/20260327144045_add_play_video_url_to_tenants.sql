/*
  # Add play_video_url to tenants

  1. Modified Tables
    - `tenants`
      - `play_video_url` (text, nullable) - Video URL for SaiPlay login screen animated background

  2. Notes
    - Supports MP4 or WebM video URLs for autoplay background on the login screen
    - Falls back to play_background_url (static image) or animated CSS if not set
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'play_video_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN play_video_url text;
  END IF;
END $$;
