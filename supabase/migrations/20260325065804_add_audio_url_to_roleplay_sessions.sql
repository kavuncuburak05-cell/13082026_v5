/*
  # Add audio_url column to roleplay_sessions

  1. Modified Tables
    - `roleplay_sessions`
      - Added `audio_url` (text, nullable) - URL to audio recording of the session

  2. Notes
    - Allows storing audio recording links for session playback
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_sessions' AND column_name = 'audio_url'
  ) THEN
    ALTER TABLE roleplay_sessions ADD COLUMN audio_url text;
  END IF;
END $$;
