/*
  # Add VAPI API Key to Tenants

  1. Changes
    - Add `vapi_api_key` column to `tenants` table
    - This allows tenants to use VAPI AI as an alternative to ElevenLabs

  2. Security
    - Existing RLS policies automatically apply to the new column
*/

-- Add vapi_api_key column to tenants table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'vapi_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN vapi_api_key text;
  END IF;
END $$;
