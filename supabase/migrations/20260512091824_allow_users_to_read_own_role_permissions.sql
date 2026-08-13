/*
  # Allow users to read their own role's permissions

  1. Changes
    - Updates the SELECT policy on `role_permissions` to also allow regular users
      to read the permissions of their assigned custom_role
    - Previously only superadmin and admin could read role_permissions, which meant
      regular users could not load their own permission set on login

  2. Purpose
    - When a "user" role logs in, the frontend fetches role_permissions for their
      custom_role_id to determine what modules/pages they can access
    - Without this fix, the RLS blocks the query and the user sees nothing

  3. Security
    - Users can ONLY read permissions for their own assigned role (custom_role_id)
    - Admins can read all permissions in their tenant
    - Superadmins can read all permissions across all tenants
*/

DROP POLICY IF EXISTS "Users can view role permissions" ON role_permissions;

CREATE POLICY "Users can view role permissions"
  ON role_permissions FOR SELECT
  TO authenticated
  USING (
    -- Superadmins can read all
    (EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'superadmin'
    ))
    OR
    -- Admins can read all permissions in their tenant
    (role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid() AND up.role = 'admin'
    ))
    OR
    -- Regular users can read only their own assigned role's permissions
    (role_id IN (
      SELECT up.custom_role_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.custom_role_id IS NOT NULL
    ))
  );
