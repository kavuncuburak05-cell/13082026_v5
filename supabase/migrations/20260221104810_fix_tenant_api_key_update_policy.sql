/*
  # Fix Tenant API Key Update Policy

  1. Changes
    - Drop conflicting update policies
    - Create single comprehensive policy that allows:
      * Superadmins to update any tenant
      * Regular users to update only their own tenant's API keys

  2. Security
    - Superadmins have full access
    - Regular users can only update their own tenant
    - All updates require authentication
*/

-- Drop existing conflicting policies
DROP POLICY IF EXISTS "Users can update own tenant api keys" ON tenants;
DROP POLICY IF EXISTS "Superadmins can update tenants" ON tenants;

-- Create unified policy for tenant updates
CREATE POLICY "Allow tenant API key updates"
  ON tenants FOR UPDATE
  TO authenticated
  USING (
    -- Superadmins can update any tenant
    public.get_user_role(auth.uid()) = 'superadmin'
    OR
    -- Regular authenticated users can update their own tenant
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = tenants.id
    )
  )
  WITH CHECK (
    -- Superadmins can update any tenant
    public.get_user_role(auth.uid()) = 'superadmin'
    OR
    -- Regular authenticated users can update their own tenant
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = tenants.id
    )
  );
