/*
  # Add Duration Minutes to Roleplay Assignments

  1. Modified Tables
    - `roleplay_assignments`
      - `duration_minutes` (integer) - Maximum session duration in minutes. When set, a countdown timer runs during the session and auto-ends the call when time expires.

  2. Notes
    - Nullable field - when null, no time limit is enforced
    - Default is null (unlimited)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_assignments' AND column_name = 'duration_minutes'
  ) THEN
    ALTER TABLE roleplay_assignments ADD COLUMN duration_minutes integer DEFAULT NULL;
  END IF;
END $$;