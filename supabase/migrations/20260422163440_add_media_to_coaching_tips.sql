/*
  # Add media support to coaching tips

  1. Modified Tables
    - `roleplay_coaching_tips`
      - `media_url` (text, nullable) - URL of attached audio or image file in storage
      - `media_type` (text, nullable) - Type of media: 'audio' or 'image'

  2. Notes
    - Nullable columns to keep backward compatibility with text-only tips
    - Media files are stored in the 'coaching-media' storage bucket
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_coaching_tips' AND column_name = 'media_url'
  ) THEN
    ALTER TABLE roleplay_coaching_tips ADD COLUMN media_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roleplay_coaching_tips' AND column_name = 'media_type'
  ) THEN
    ALTER TABLE roleplay_coaching_tips ADD COLUMN media_type text CHECK (media_type IN ('audio', 'image'));
  END IF;
END $$;
