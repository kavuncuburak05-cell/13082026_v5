/*
  # Add coach identity to coaching tips

  1. Modified Tables
    - `roleplay_coaching_tips`
      - `sent_by_id` (uuid, nullable) - References the user who sent the coaching tip
      - `sent_by_name` (text, nullable) - Display name of the coach for quick rendering

  2. Notes
    - Both columns are nullable to maintain backward compatibility with existing rows
    - sent_by_name is denormalized for performance in realtime rendering
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_coaching_tips' AND column_name = 'sent_by_id'
  ) THEN
    ALTER TABLE roleplay_coaching_tips ADD COLUMN sent_by_id uuid REFERENCES auth.users(id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_coaching_tips' AND column_name = 'sent_by_name'
  ) THEN
    ALTER TABLE roleplay_coaching_tips ADD COLUMN sent_by_name text DEFAULT '';
  END IF;
END $$;
