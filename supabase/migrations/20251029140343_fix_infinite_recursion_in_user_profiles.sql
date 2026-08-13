/*
  # Fix Infinite Recursion in user_profiles RLS Policies

  1. Problem
    - Admin policies were querying user_profiles table within policies of the same table
    - This created infinite recursion: "infinite recursion detected in policy"
  
  2. Solution
    - Store admin role in JWT metadata during user creation
    - Use auth.jwt() to check role instead of querying user_profiles table
    - This breaks the recursive dependency
  
  3. Changes
    - Drop existing problematic policies
    - Create new policies using JWT-based role checking
    - Update handle_new_user function to store role in JWT metadata
*/

-- Drop all existing policies on user_profiles
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON user_profiles;
DROP POLICY IF EXISTS "Admins can view all profiles in their tenant" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update profiles" ON user_profiles;
DROP POLICY IF EXISTS "Admins can delete users" ON user_profiles;

-- Create simple, non-recursive policies
-- SELECT policies
CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Admins can view all tenant profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'role', 'user') = 'admin'
    AND tenant_id::text = COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'tenant_id', tenant_id::text)
  );

-- INSERT policy (only system can insert via trigger)
CREATE POLICY "System can insert profiles"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (false);

-- UPDATE policies
CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid() 
    AND role = (SELECT role FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Admins can update tenant users"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'role', 'user') = 'admin'
    AND tenant_id::text = COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'tenant_id', tenant_id::text)
  )
  WITH CHECK (
    COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'role', 'user') = 'admin'
    AND tenant_id::text = COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'tenant_id', tenant_id::text)
  );

-- DELETE policy
CREATE POLICY "Admins can delete tenant users"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'role', 'user') = 'admin'
    AND tenant_id::text = COALESCE((auth.jwt()->>'app_metadata')::jsonb->>'tenant_id', tenant_id::text)
    AND id != auth.uid()
  );

-- Update handle_new_user function to set role in JWT metadata
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  default_tenant_id uuid;
  user_tenant_id uuid;
  is_first_user boolean;
BEGIN
  user_tenant_id := (NEW.raw_user_meta_data->>'tenant_id')::uuid;
  
  IF user_tenant_id IS NULL THEN
    SELECT id INTO default_tenant_id
    FROM tenants
    WHERE tenant_code = 'sainovasyon'
    LIMIT 1;
    
    user_tenant_id := default_tenant_id;
  END IF;

  SELECT NOT EXISTS (
    SELECT 1 FROM user_profiles WHERE tenant_id = user_tenant_id
  ) INTO is_first_user;

  INSERT INTO user_profiles (
    id,
    email,
    full_name,
    plan_type,
    billing_period,
    subscription_status,
    cv_analyses_used,
    cv_analyses_limit,
    role,
    user_count,
    tenant_id,
    created_at
  ) VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'plan_type', 'free'),
    'monthly',
    'active',
    0,
    CASE COALESCE(NEW.raw_user_meta_data->>'plan_type', 'free')
      WHEN 'free' THEN 10
      WHEN 'basic' THEN 100
      WHEN 'plus' THEN 500
      ELSE 10
    END,
    CASE WHEN is_first_user THEN 'admin' ELSE 'user' END,
    COALESCE((NEW.raw_user_meta_data->>'user_count')::integer, 1),
    user_tenant_id,
    NOW()
  );

  -- Update user's app_metadata with role and tenant_id for JWT
  UPDATE auth.users
  SET raw_app_meta_data = jsonb_build_object(
    'role', CASE WHEN is_first_user THEN 'admin' ELSE 'user' END,
    'tenant_id', user_tenant_id::text
  )
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
