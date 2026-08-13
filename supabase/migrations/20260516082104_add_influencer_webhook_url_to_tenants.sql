/*
  # Add AI Influencer Webhook URL to Tenants

  1. Modified Tables
    - `tenants`
      - `influencer_webhook_url` (text, nullable) - N8N webhook URL for AI Influencer content generation

  2. Notes
    - Follows same pattern as other webhook URL columns (survey_webhook_url, email_webhook_url, etc.)
    - Used to trigger N8N workflows for AI influencer content creation
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'influencer_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN influencer_webhook_url text;
  END IF;
END $$;
