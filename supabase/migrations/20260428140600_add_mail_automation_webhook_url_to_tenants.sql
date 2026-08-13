/*
  # Add mail automation webhook URL to tenants

  1. Modified Tables
    - `tenants`
      - `mail_automation_webhook_url` (text, nullable) - Webhook URL for mail automation triggers

  2. Notes
    - Follows the same pattern as survey_webhook_url, email_webhook_url, etc.
    - SuperAdmin can configure per tenant
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'mail_automation_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN mail_automation_webhook_url text;
  END IF;
END $$;
