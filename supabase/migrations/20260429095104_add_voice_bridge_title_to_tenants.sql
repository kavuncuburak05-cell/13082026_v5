/*
  # Add voice_bridge_title to tenants

  1. Modified Tables
    - `tenants`
      - `voice_bridge_title` (text) - Custom title displayed in the SAI Demos header.
        Defaults to 'AI Agent' if not set.

  2. Important Notes
    - Nullable field, UI falls back to 'AI Agent' when not set
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'voice_bridge_title'
  ) THEN
    ALTER TABLE tenants ADD COLUMN voice_bridge_title text DEFAULT NULL;
  END IF;
END $$;
