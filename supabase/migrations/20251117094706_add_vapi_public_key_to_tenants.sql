/*
  # Add VAPI Public Key to Tenants

  1. Changes
    - Add `vapi_public_key` column to `tenants` table
      - Used for VAPI Web SDK (client-side voice calls)
      - Separate from `vapi_api_key` (backend API)
    
  2. Security
    - Public key is safe to expose to client
    - Stored at tenant level for centralized management
*/

-- Add vapi_public_key column
ALTER TABLE tenants 
ADD COLUMN IF NOT EXISTS vapi_public_key text;

-- Add comment for clarity
COMMENT ON COLUMN tenants.vapi_public_key IS 'VAPI Public API Key for Web SDK (client-side voice calls)';
COMMENT ON COLUMN tenants.vapi_api_key IS 'VAPI Private API Key for backend operations (assistant management)';
