/*
  # Add training webhook URL to tenants

  1. Modified Tables
    - `tenants`
      - Added `training_webhook_url` (text, nullable) - URL for push notifications when training videos are created/updated/deleted

  2. Important Notes
    - This URL will receive POST requests with training video data whenever content changes
    - Follows the same pattern as existing webhook columns (appointment_webhook_url, email_webhook_url, etc.)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'training_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN training_webhook_url text;
  END IF;
END $$;
