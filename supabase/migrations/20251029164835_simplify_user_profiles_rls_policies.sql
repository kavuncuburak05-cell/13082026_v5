/*
  # Simplify user_profiles RLS policies

  1. Problem
    - Current UPDATE policies are too complex and blocking superadmin
    - WITH CHECK clauses are causing rejections
    - Need simpler, more direct approach

  2. Solution
    - Use separate, non-overlapping policies for each role
    - Superadmin has unrestricted access (no WITH CHECK restrictions)
    - Remove complex subqueries from WITH CHECK
    - Each policy is self-contained

  3. Security
    - Superadmin: Full access to all users
    - Admin: Can manage users in their tenant
    - User: Can update own profile (except role/tenant)
*/

-- Drop all existing UPDATE policies
DROP POLICY IF EXISTS "Superadmins can update all fields" ON user_profiles;
DROP POLICY IF EXISTS "Admins can update tenant users" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;

-- Policy 1: Superadmin has full access
CREATE POLICY "superadmin_update_all"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin'
  )
  WITH CHECK (
    true
  );

-- Policy 2: Admin can update users in same tenant (but not change tenant_id or promote to superadmin)
CREATE POLICY "admin_update_tenant_users"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    AND tenant_id::text = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  )
  WITH CHECK (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    AND tenant_id::text = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
    AND role != 'superadmin'
  );

-- Policy 3: Users can update their own non-critical fields
CREATE POLICY "user_update_own_profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
  )
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT role FROM user_profiles WHERE id = auth.uid() LIMIT 1)
    AND tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() LIMIT 1)
  );
