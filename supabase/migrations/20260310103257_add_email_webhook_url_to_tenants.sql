/*
  # Add email webhook URL to tenants

  1. Modified Tables
    - `tenants`
      - Added `email_webhook_url` (text, nullable) - stores the n8n webhook URL for email campaigns per tenant

  2. Notes
    - Only superadmins can configure this URL via the Email Marketing settings
    - Once set, all campaigns for the tenant will use this URL automatically
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'email_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN email_webhook_url text;
  END IF;
END $$;
