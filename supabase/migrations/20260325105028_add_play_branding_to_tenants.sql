/*
  # Add SaiPlay Branding Columns to Tenants

  1. Modified Tables
    - `tenants`
      - `play_background_url` (text) - Background image URL for SaiPlay standalone login screen
      - `play_logo_url` (text) - Logo URL displayed on SaiPlay standalone login screen

  2. Notes
    - These columns allow per-tenant customization of the SaiPlay standalone portal
    - Admins can upload custom backgrounds and logos via the tenant management panel
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'play_background_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN play_background_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'play_logo_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN play_logo_url text;
  END IF;
END $$;