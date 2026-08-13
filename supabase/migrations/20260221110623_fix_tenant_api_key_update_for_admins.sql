/*
  # Fix Tenant API Key Update Policy for Admins

  1. Changes
    - Drop existing "Allow tenant API key updates" policy
    - Create new policy that allows both superadmins and admins to update tenant API keys
    - Admins can only update their own tenant
    - Superadmins can update any tenant
  
  2. Security
    - Maintains tenant isolation
    - Admins restricted to their own tenant
    - Superadmins have full access
*/

-- Drop existing policy
DROP POLICY IF EXISTS "Allow tenant API key updates" ON tenants;

-- Create new comprehensive update policy
CREATE POLICY "Admins and superadmins can update tenant API keys"
  ON tenants
  FOR UPDATE
  TO authenticated
  USING (
    get_user_role(auth.uid()) = 'superadmin'
    OR (
      get_user_role(auth.uid()) = 'admin'
      AND id = get_user_tenant(auth.uid())
    )
  )
  WITH CHECK (
    get_user_role(auth.uid()) = 'superadmin'
    OR (
      get_user_role(auth.uid()) = 'admin'
      AND id = get_user_tenant(auth.uid())
    )
  );
