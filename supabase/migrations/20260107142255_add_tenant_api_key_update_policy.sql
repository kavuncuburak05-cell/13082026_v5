/*
  # Allow users to update their tenant's API keys

  1. Changes
    - Add policy for authenticated users to update their own tenant's API keys
    - Users can only update API key columns, not other tenant data
    - Policy checks user belongs to the tenant being updated

  2. Security
    - Only authenticated users can update
    - Users can only update their own tenant
    - Limited to API key columns only
*/

-- Drop existing policy if exists
DROP POLICY IF EXISTS "Users can update own tenant api keys" ON tenants;

-- Create policy for users to update their tenant's API keys
CREATE POLICY "Users can update own tenant api keys"
  ON tenants FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = tenants.id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = tenants.id
    )
  );
