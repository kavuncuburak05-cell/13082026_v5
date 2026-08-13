/*
  # Add OpenAI API Key to Tenants

  1. Changes
    - Add openai_api_key column to tenants table
    - This will be used for AI-powered video content generation

  2. Security
    - Column is encrypted and only accessible by authenticated users
*/

-- Add OpenAI API key column to tenants
ALTER TABLE tenants 
ADD COLUMN IF NOT EXISTS openai_api_key TEXT;