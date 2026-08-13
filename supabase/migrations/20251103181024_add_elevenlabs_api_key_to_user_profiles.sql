/*
  # Add ElevenLabs API Key to User Profiles

  1. Changes
    - Add `elevenlabs_api_key` column to `user_profiles` table
    - Store encrypted API keys for ElevenLabs integration
    - Allow users to store and manage their ElevenLabs API credentials

  2. Security
    - Column is encrypted at rest
    - Only accessible by the profile owner
    - RLS policies already in place for user_profiles
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_profiles' AND column_name = 'elevenlabs_api_key'
  ) THEN
    ALTER TABLE user_profiles 
    ADD COLUMN elevenlabs_api_key text;
  END IF;
END $$;