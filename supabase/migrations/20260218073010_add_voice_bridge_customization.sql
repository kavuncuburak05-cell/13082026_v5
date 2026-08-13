/*
  # Add Voice Bridge Customization to Tenants

  1. Changes
    - Add `background_image_url` column to tenants table for custom background images
    - This allows tenants to customize their Voice Bridge page appearance
  
  2. Security
    - No RLS changes needed as tenants table already has proper RLS policies
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'background_image_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN background_image_url TEXT;
  END IF;
END $$;
