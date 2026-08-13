/*
  # Fix superadmin cross-tenant access for roles and permissions

  1. Changes
    - Update SELECT policy on `custom_roles` to allow superadmins to view ALL tenants' roles
    - Update SELECT policy on `role_permissions` to allow superadmins to view ALL role permissions
    - Update INSERT/UPDATE/DELETE policies on `role_permissions` so superadmins can manage any role's permissions

  2. Purpose
    - Superadmins should be able to view and manage roles from ALL tenants, not just their own
    - Admin users remain restricted to their own tenant's roles

  3. Security
    - Only superadmin role gets cross-tenant access
    - Admin users continue to be restricted to their own tenant
*/

-- Fix custom_roles SELECT policy: superadmins see ALL, admins see own tenant
DROP POLICY IF EXISTS "Admins can view roles in their tenant" ON custom_roles;
CREATE POLICY "Admins and superadmins can view roles"
  ON custom_roles FOR SELECT
  TO authenticated
  USING (
    (EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'superadmin'
    ))
    OR
    (tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'admin'
    ))
  );

-- Fix role_permissions SELECT policy: superadmins see ALL
DROP POLICY IF EXISTS "Users can view permissions for roles in their tenant" ON role_permissions;
CREATE POLICY "Users can view role permissions"
  ON role_permissions FOR SELECT
  TO authenticated
  USING (
    (EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'superadmin'
    ))
    OR
    (role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid() AND up.role = 'admin'
    ))
  );

-- Fix role_permissions INSERT policy: superadmins can insert for any role
DROP POLICY IF EXISTS "Admins can insert permissions for roles in their tenant" ON role_permissions;
CREATE POLICY "Admins can insert role permissions"
  ON role_permissions FOR INSERT
  TO authenticated
  WITH CHECK (
    (EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'superadmin'
    ))
    OR
    (role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid() AND up.role = 'admin'
    ))
  );

-- Fix role_permissions UPDATE policy: superadmins can update any role's permissions
DROP POLICY IF EXISTS "Admins can update permissions for roles in their tenant" ON role_permissions;
CREATE POLICY "Admins can update role permissions"
  ON role_permissions FOR UPDATE
  TO authenticated
  USING (
    (EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'superadmin'
    ))
    OR
    (role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid() AND up.role = 'admin'
    ))
  )
  WITH CHECK (
    (EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'superadmin'
    ))
    OR
    (role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid() AND up.role = 'admin'
    ))
  );

-- Fix role_permissions DELETE policy: superadmins can delete any role's permissions
DROP POLICY IF EXISTS "Admins can delete permissions for roles in their tenant" ON role_permissions;
CREATE POLICY "Admins can delete role permissions"
  ON role_permissions FOR DELETE
  TO authenticated
  USING (
    (EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role = 'superadmin'
    ))
    OR
    (role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid() AND up.role = 'admin'
    ))
  );
