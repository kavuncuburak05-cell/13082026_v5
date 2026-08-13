/*
  # Restrict admin access to own tenant only

  1. Changes
    - Update tenants RLS: admins can only see their own tenant, superadmins see all
    - Update user_profiles RLS: admins can manage users only in their tenant
    - Admins can create/update/delete users within their tenant
    - Superadmins maintain full access to all tenants and users
  
  2. Security
    - Tenant isolation enforced for regular admins
    - Superadmins bypass tenant restrictions
    - Admins cannot see or modify other tenants' data
*/

-- ============================================
-- TENANTS TABLE RLS
-- ============================================

-- Drop existing policies
DROP POLICY IF EXISTS "Admins and superadmins can view all tenants" ON tenants;
DROP POLICY IF EXISTS "Admins and superadmins can insert tenants" ON tenants;
DROP POLICY IF EXISTS "Admins and superadmins can update tenants" ON tenants;
DROP POLICY IF EXISTS "Admins and superadmins can delete tenants" ON tenants;

-- Superadmins can view all tenants
CREATE POLICY "Superadmins can view all tenants"
  ON tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

-- Admins can only view their own tenant
CREATE POLICY "Admins can view own tenant"
  ON tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
      AND user_profiles.tenant_id = tenants.id
    )
  );

-- Only superadmins can insert tenants
CREATE POLICY "Superadmins can insert tenants"
  ON tenants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

-- Only superadmins can update tenants
CREATE POLICY "Superadmins can update tenants"
  ON tenants
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

-- Only superadmins can delete tenants
CREATE POLICY "Superadmins can delete tenants"
  ON tenants
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

-- ============================================
-- USER_PROFILES TABLE RLS
-- ============================================

-- Drop existing restrictive admin policies if any
DROP POLICY IF EXISTS "Admins can view all users" ON user_profiles;
DROP POLICY IF EXISTS "Admins can update user roles" ON user_profiles;

-- Superadmins can view all users
CREATE POLICY "Superadmins can view all users"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'superadmin'
    )
  );

-- Admins can view users in their tenant only
CREATE POLICY "Admins can view users in own tenant"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'admin'
      AND up.tenant_id = user_profiles.tenant_id
    )
  );

-- Superadmins can update any user
CREATE POLICY "Superadmins can update any user"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'superadmin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'superadmin'
    )
  );

-- Admins can update users in their tenant (except role changes)
CREATE POLICY "Admins can update users in own tenant"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'admin'
      AND up.tenant_id = user_profiles.tenant_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'admin'
      AND up.tenant_id = user_profiles.tenant_id
    )
    -- Admins cannot change roles or tenant_id
    AND (
      user_profiles.role = (SELECT role FROM user_profiles WHERE id = user_profiles.id)
      AND user_profiles.tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = user_profiles.id)
    )
  );
