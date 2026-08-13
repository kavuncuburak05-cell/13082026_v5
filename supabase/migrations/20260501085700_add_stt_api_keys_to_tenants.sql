/*
  # Add STT API Keys to Tenants

  1. Modified Tables
    - `tenants`: Add columns for Speech-to-Text API keys
      - `google_stt_api_key` (text, nullable) - Google Cloud STT API key
      - `azure_stt_api_key` (text, nullable) - Azure Cognitive Services Speech key
      - `azure_stt_region` (text, nullable) - Azure region for STT service

  2. Notes
    - openai_api_key column already exists from a previous migration
    - These keys are used server-side only for audio transcription
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'google_stt_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN google_stt_api_key text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'azure_stt_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN azure_stt_api_key text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'azure_stt_region'
  ) THEN
    ALTER TABLE tenants ADD COLUMN azure_stt_region text;
  END IF;
END $$;
