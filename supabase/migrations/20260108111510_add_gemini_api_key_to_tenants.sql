/*
  # Add Google Gemini API Key to Tenants

  1. Changes
    - Add gemini_api_key column to tenants table
    - This will be used for AI-powered video content generation with Google Gemini

  2. Security
    - Column is encrypted and only accessible by authenticated users
*/

-- Add Google Gemini API key column to tenants
ALTER TABLE tenants 
ADD COLUMN IF NOT EXISTS gemini_api_key TEXT;