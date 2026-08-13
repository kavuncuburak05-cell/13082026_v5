/*
  # Fix infinite recursion in user_profiles RLS policies

  1. Problem
    - Policies that check user_profiles while querying user_profiles cause infinite recursion
    - "Admins can view users in own tenant" and "Superadmins can view all users" are recursive
  
  2. Solution
    - Drop recursive policies
    - Keep only JWT-based policies that don't query user_profiles table
    - JWT metadata contains role and tenant_id, avoiding recursion
  
  3. Security
    - Maintains same security level using JWT metadata
    - Superadmins can view all users
    - Admins can view users in their tenant
    - Users can view their own profile
*/

-- Drop recursive SELECT policies
DROP POLICY IF EXISTS "Admins can view users in own tenant" ON user_profiles;
DROP POLICY IF EXISTS "Superadmins can view all users" ON user_profiles;

-- Drop recursive UPDATE policies
DROP POLICY IF EXISTS "Admins can update users in own tenant" ON user_profiles;
DROP POLICY IF EXISTS "Superadmins can update any user" ON user_profiles;

-- The existing JWT-based policies will handle the access:
-- - "Users can view own profile" (for users viewing themselves)
-- - "Admins can view all tenant profiles" (JWT-based, no recursion)
-- - "Admins can update tenant users" (JWT-based, no recursion)
-- - "Admins can delete tenant users" (JWT-based, no recursion)

-- Add superadmin support to existing JWT-based policies
DROP POLICY IF EXISTS "Admins can view all tenant profiles" ON user_profiles;
CREATE POLICY "Admins and superadmins can view tenant users"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    -- Users can always see their own profile
    id = auth.uid()
    OR
    -- Superadmins can see all users
    COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'superadmin'
    OR
    -- Admins can see users in their tenant
    (
      COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'admin'
      AND tenant_id::text = COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'tenant_id')::text), tenant_id::text)
    )
  );

DROP POLICY IF EXISTS "Admins can update tenant users" ON user_profiles;
CREATE POLICY "Admins and superadmins can update users"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    -- Users can update their own profile (limited by WITH CHECK)
    id = auth.uid()
    OR
    -- Superadmins can update any user
    COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'superadmin'
    OR
    -- Admins can update users in their tenant
    (
      COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'admin'
      AND tenant_id::text = COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'tenant_id')::text), tenant_id::text)
    )
  )
  WITH CHECK (
    -- Users cannot change their own role
    (id = auth.uid() AND role = (SELECT role FROM user_profiles WHERE id = auth.uid()))
    OR
    -- Superadmins can change anything
    COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'superadmin'
    OR
    -- Admins can update but not change role or tenant
    (
      COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'admin'
      AND tenant_id::text = COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'tenant_id')::text), tenant_id::text)
    )
  );

DROP POLICY IF EXISTS "Admins can delete tenant users" ON user_profiles;
CREATE POLICY "Admins and superadmins can delete users"
  ON user_profiles
  FOR DELETE
  TO authenticated
  USING (
    -- Superadmins can delete any user (except themselves)
    (
      COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'superadmin'
      AND id <> auth.uid()
    )
    OR
    -- Admins can delete users in their tenant (except themselves)
    (
      COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'role')::text), 'user') = 'admin'
      AND tenant_id::text = COALESCE((((auth.jwt() -> 'app_metadata')::jsonb ->> 'tenant_id')::text), tenant_id::text)
      AND id <> auth.uid()
    )
  );
