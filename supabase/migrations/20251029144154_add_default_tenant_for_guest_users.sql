/*
  # Add Default Tenant for Guest Users
  
  1. Changes
    - Create a default "Guest" tenant for unauthenticated users
    - Make tenant_id nullable on candidate_analysis_results
    - Guest users (without User_ID) will use the default tenant
    
  2. Security
    - Guest tenant is used only for temporary/public analysis results
    - RLS policies already handle tenant isolation
*/

-- Make tenant_id nullable to allow guest users
ALTER TABLE candidate_analysis_results 
ALTER COLUMN tenant_id DROP NOT NULL;

-- Create a default tenant for guest users if it doesn't exist
INSERT INTO tenants (id, tenant_code, tenant_name, is_active, created_at)
VALUES (
  '00000000-0000-0000-0000-000000000000',
  'GUEST',
  'Guest Tenant',
  true,
  now()
)
ON CONFLICT (id) DO NOTHING;
