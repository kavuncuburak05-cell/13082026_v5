/*
  # Add Hume AI API key to tenants

  1. Modified Tables
    - `tenants`
      - Added `hume_api_key` (text, nullable) - Hume AI API key for real-time voice emotion analysis

  2. Notes
    - Used by the Expression Measurement Streaming API for prosody-based emotion detection
    - Stored per-tenant for multi-tenant isolation
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'hume_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN hume_api_key text;
  END IF;
END $$;
