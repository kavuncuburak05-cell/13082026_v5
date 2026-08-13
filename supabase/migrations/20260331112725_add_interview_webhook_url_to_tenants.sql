/*
  # Add interview webhook URL to tenants

  1. Modified Tables
    - `tenants`
      - Added `interview_webhook_url` (text, nullable) - Webhook URL for interview scheduling automation

  2. Important Notes
    - This column stores the webhook URL that gets triggered when interview calls are scheduled
    - Follows the same pattern as existing appointment_webhook_url and survey_webhook_url columns
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'interview_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN interview_webhook_url text;
  END IF;
END $$;