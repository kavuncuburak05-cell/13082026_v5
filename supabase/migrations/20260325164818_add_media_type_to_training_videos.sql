/*
  # Add media_type column to training_videos

  1. Modified Tables
    - `training_videos`
      - Added `media_type` (text) - stores the type of media: 'video', 'audio', 'document'
        Defaults to 'video' for backward compatibility

  2. Notes
    - This allows training materials to include audio files (mp3, wav, etc.) 
      and documents alongside video content
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'training_videos' AND column_name = 'media_type'
  ) THEN
    ALTER TABLE training_videos ADD COLUMN media_type text NOT NULL DEFAULT 'video';
  END IF;
END $$;
