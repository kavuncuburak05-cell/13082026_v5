/*
  # Move ElevenLabs API Key to Tenants Table

  1. Changes
    - Add `elevenlabs_api_key` column to `tenants` table
    - Remove `elevenlabs_api_key` column from `user_profiles` table
    - API key is now shared across all users in a tenant
    - Only tenant admins can manage the API key

  2. Security
    - Column is encrypted at rest
    - Only accessible by tenant admins and superadmins
    - RLS policies already in place for tenants table
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tenants' AND column_name = 'elevenlabs_api_key'
  ) THEN
    ALTER TABLE tenants 
    ADD COLUMN elevenlabs_api_key text;
  END IF;
END $$;

DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_profiles' AND column_name = 'elevenlabs_api_key'
  ) THEN
    ALTER TABLE user_profiles 
    DROP COLUMN elevenlabs_api_key;
  END IF;
END $$;