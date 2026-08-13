/*
  # Add iyzico API keys to tenants table

  1. Modified Tables
    - `tenants`
      - `iyzico_api_key` (text) - iyzico API key for the tenant
      - `iyzico_secret_key` (text) - iyzico secret key for the tenant

  2. Notes
    - These columns allow per-tenant iyzico configuration
    - Falls back to environment variables if not set
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'iyzico_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN iyzico_api_key text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'iyzico_secret_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN iyzico_secret_key text;
  END IF;
END $$;
