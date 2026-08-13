/*
  # Add Groq API Key to Tenants

  1. Changes
    - Add `groq_api_key` column to `tenants` table for storing Groq API credentials
    - Groq provides ultra-fast LLM inference with generous free tier limits

  2. Security
    - Column is text type to store encrypted API keys
    - Protected by existing RLS policies on tenants table
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'groq_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN groq_api_key text;
  END IF;
END $$;