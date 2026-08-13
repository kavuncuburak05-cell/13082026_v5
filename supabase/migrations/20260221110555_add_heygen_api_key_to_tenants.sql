/*
  # Add HeyGen API Key to Tenants

  1. Changes
    - Add `heygen_api_key` column to `tenants` table
    - Column is nullable text type to store HeyGen API credentials
  
  2. Security
    - No RLS changes needed (inherits existing tenant security policies)
*/

-- Add heygen_api_key column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'heygen_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN heygen_api_key TEXT;
  END IF;
END $$;
