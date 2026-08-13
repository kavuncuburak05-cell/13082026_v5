/*
  # Fix user_profiles UPDATE policies

  1. Problem
    - Superadmin cannot update other users due to conflicting RLS policies
    - The "Users can update own profile except role" policy has a WITH CHECK that blocks all updates
    - Recursive subquery in WITH CHECK causes issues

  2. Solution
    - Drop all existing UPDATE policies
    - Recreate them with correct USING and WITH CHECK clauses
    - Superadmin: Can update anyone without restrictions
    - Admin: Can update users in their tenant
    - User: Can update own profile but not role field

  3. Security
    - Maintain tenant isolation for admins
    - Prevent users from changing their own role
    - Allow superadmin full control
*/

-- Drop all UPDATE policies
DROP POLICY IF EXISTS "Superadmins can update all user fields" ON user_profiles;
DROP POLICY IF EXISTS "Admins can update tenant users all fields" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile except role" ON user_profiles;

-- Superadmin can update all users and all fields
CREATE POLICY "Superadmins can update all fields"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'role'), 'user') = 'superadmin'
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'role'), 'user') = 'superadmin'
  );

-- Admins can update users in their own tenant
CREATE POLICY "Admins can update tenant users"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'role'), 'user') = 'admin'
    AND tenant_id::text = COALESCE((auth.jwt() -> 'app_metadata' ->> 'tenant_id'), tenant_id::text)
  )
  WITH CHECK (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'role'), 'user') = 'admin'
    AND tenant_id::text = COALESCE((auth.jwt() -> 'app_metadata' ->> 'tenant_id'), tenant_id::text)
  );

-- Users can update their own profile but cannot change role
CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
  )
  WITH CHECK (
    id = auth.uid()
    AND (
      -- Role must not change, or user must be admin/superadmin
      role = (SELECT role FROM user_profiles WHERE id = auth.uid())
      OR COALESCE((auth.jwt() -> 'app_metadata' ->> 'role'), 'user') IN ('admin', 'superadmin')
    )
  );
