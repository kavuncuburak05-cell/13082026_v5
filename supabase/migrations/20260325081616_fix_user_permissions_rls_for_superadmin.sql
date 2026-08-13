/*
  # Fix user_permissions RLS policies for superadmin access

  1. Changes
    - Drop and recreate INSERT, UPDATE, DELETE policies on `user_permissions`
    - Superadmins can manage permissions for any tenant
    - Admins can manage permissions only within their own tenant
  
  2. Security
    - Superadmin gets cross-tenant access
    - Admin restricted to own tenant
    - SELECT policies remain unchanged
*/

DO $$ BEGIN
  DROP POLICY IF EXISTS "Admins can create user permissions" ON user_permissions;
  DROP POLICY IF EXISTS "Admins can update user permissions" ON user_permissions;
  DROP POLICY IF EXISTS "Admins can delete user permissions" ON user_permissions;
END $$;

CREATE POLICY "Admins can create user permissions"
  ON user_permissions FOR INSERT
  TO authenticated
  WITH CHECK (
    get_user_role(auth.uid()) = 'superadmin'
    OR (
      tenant_id = get_user_tenant(auth.uid())
      AND get_user_role(auth.uid()) = 'admin'
    )
  );

CREATE POLICY "Admins can update user permissions"
  ON user_permissions FOR UPDATE
  TO authenticated
  USING (
    get_user_role(auth.uid()) = 'superadmin'
    OR (
      tenant_id = get_user_tenant(auth.uid())
      AND get_user_role(auth.uid()) = 'admin'
    )
  )
  WITH CHECK (
    get_user_role(auth.uid()) = 'superadmin'
    OR (
      tenant_id = get_user_tenant(auth.uid())
      AND get_user_role(auth.uid()) = 'admin'
    )
  );

CREATE POLICY "Admins can delete user permissions"
  ON user_permissions FOR DELETE
  TO authenticated
  USING (
    get_user_role(auth.uid()) = 'superadmin'
    OR (
      tenant_id = get_user_tenant(auth.uid())
      AND get_user_role(auth.uid()) = 'admin'
    )
  );
