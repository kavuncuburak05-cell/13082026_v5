/*
  # Add Logo URL to Tenants Table

  ## Changes
  1. Add `logo_url` column to `tenants` table
    - Type: text (nullable)
    - Stores the URL or path to the tenant's logo image
    - Can be a Supabase Storage URL or external image URL

  ## Notes
  - Logo URLs can be updated by superadmin or tenant admins
  - Empty/null values will use default logo
*/

-- Add logo_url column to tenants table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'logo_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN logo_url text;
  END IF;
END $$;