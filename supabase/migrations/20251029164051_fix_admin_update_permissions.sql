/*
  # Fix admin and superadmin update permissions

  1. Problem
    - Admins and superadmins cannot update user plan_type and billing_period
    - WITH CHECK policy is too restrictive
  
  2. Solution
    - Allow superadmins to update all fields for any user
    - Allow admins to update all fields for users in their tenant
    - Users can only update their own profile (but cannot change their role)
  
  3. Security
    - Superadmins have full control
    - Admins can only manage users in their tenant
    - Regular users cannot change their own role
*/

-- Drop existing UPDATE policies
DROP POLICY IF EXISTS "Admins and superadmins can update users" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;

-- Create new UPDATE policy for superadmins (full control)
CREATE POLICY "Superadmins can update all user fields"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'superadmin'
  )
  WITH CHECK (
    COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'superadmin'
  );

-- Create new UPDATE policy for admins (tenant-scoped)
CREATE POLICY "Admins can update tenant users all fields"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'admin'
    AND tenant_id::text = COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'tenant_id')::text), tenant_id::text)
  )
  WITH CHECK (
    COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'admin'
    AND tenant_id::text = COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'tenant_id')::text), tenant_id::text)
  );

-- Create new UPDATE policy for regular users (can update own profile but not role)
CREATE POLICY "Users can update own profile except role"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
  )
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT role FROM user_profiles WHERE id = auth.uid())
  );
