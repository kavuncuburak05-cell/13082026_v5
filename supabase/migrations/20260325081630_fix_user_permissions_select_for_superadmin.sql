/*
  # Fix user_permissions SELECT policy for superadmin

  1. Changes
    - Drop and recreate the admin SELECT policy
    - Superadmins can view all user permissions across tenants
    - Admins can view permissions within their own tenant only

  2. Security
    - Users can still view their own permissions (existing policy unchanged)
    - Admin restricted to own tenant
    - Superadmin gets cross-tenant read access
*/

DO $$ BEGIN
  DROP POLICY IF EXISTS "Admins can view user permissions in their tenant" ON user_permissions;
END $$;

CREATE POLICY "Admins can view user permissions in their tenant"
  ON user_permissions FOR SELECT
  TO authenticated
  USING (
    get_user_role(auth.uid()) = 'superadmin'
    OR (
      tenant_id = get_user_tenant(auth.uid())
      AND get_user_role(auth.uid()) = 'admin'
    )
  );
