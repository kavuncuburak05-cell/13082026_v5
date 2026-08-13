/*
  # Add User Tenant Read Policy
  
  1. Changes
    - Add policy for normal users to read their own tenant information
    - This allows users to fetch module permissions from their tenant
  
  2. Security
    - Users can only read their own tenant (based on user_profiles.tenant_id)
    - No write access, only SELECT
*/

-- Allow users to read their own tenant information
CREATE POLICY "Users can view own tenant"
  ON tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM user_profiles
      WHERE user_profiles.id = auth.uid()
        AND user_profiles.tenant_id = tenants.id
    )
  );
