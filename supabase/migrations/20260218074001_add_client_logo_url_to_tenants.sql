/*
  # Add Client Logo URL to Tenants Table

  1. Changes
    - Add `client_logo_url` column to `tenants` table
      - Stores the brand logo that appears at the top of Voice Bridge page
      - Allows Base64 encoded images (text format)
      - Nullable field

  2. Notes
    - This logo will be displayed prominently at the top center of the Voice Bridge interface
    - Used for displaying the client/brand logo (e.g., "Borusan Otomotiv")
    - Different from the system logo which appears in the header
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'client_logo_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN client_logo_url text;
  END IF;
END $$;