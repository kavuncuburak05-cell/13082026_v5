/*
  # Add vapi_call_id to roleplay_sessions

  1. Modified Tables
    - `roleplay_sessions`
      - Added `vapi_call_id` (text, nullable) - stores the VAPI call ID for linking recording URLs

  2. Notes
    - This allows us to match VAPI call recordings with roleplay sessions
    - The audio_url column already exists but was never populated
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_sessions' AND column_name = 'vapi_call_id'
  ) THEN
    ALTER TABLE roleplay_sessions ADD COLUMN vapi_call_id text;
  END IF;
END $$;
