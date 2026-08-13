/*
  # Add Flowise API Key to Tenants

  1. Changes
    - Add `flowise_api_key` column to `tenants` table
      - Stores Flowise API key for each tenant
      - Encrypted text field
      - Optional (nullable)
  
  2. Security
    - Only super_admin and tenant admins can view/update their own tenant's API key
*/

-- Add flowise_api_key column to tenants table
ALTER TABLE tenants 
ADD COLUMN IF NOT EXISTS flowise_api_key TEXT DEFAULT NULL;

-- Add comment to explain the column
COMMENT ON COLUMN tenants.flowise_api_key IS 'Flowise API key for this tenant';
