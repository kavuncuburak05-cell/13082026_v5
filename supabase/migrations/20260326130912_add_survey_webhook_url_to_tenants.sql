/*
  # Add survey webhook URL to tenants

  1. Modified Tables
    - `tenants`
      - `survey_webhook_url` (text, nullable) - Webhook URL for survey call automation

  2. Notes
    - Allows each tenant to configure their own survey call webhook endpoint
    - Defaults to null (not configured)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'survey_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN survey_webhook_url text;
  END IF;
END $$;