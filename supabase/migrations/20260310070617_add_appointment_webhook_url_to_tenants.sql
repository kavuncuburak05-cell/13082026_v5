/*
  # Add appointment webhook URL to tenants

  1. Modified Tables
    - `tenants`
      - `appointment_webhook_url` (text, nullable) - URL for the appointment scheduling webhook that gets triggered when an Excel file is uploaded

  2. Notes
    - This allows superadmins to configure a custom webhook URL per tenant
    - The URL is used by the Appointment Scheduler feature to trigger external automation workflows
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'appointment_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN appointment_webhook_url text;
  END IF;
END $$;
