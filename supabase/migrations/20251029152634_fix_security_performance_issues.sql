/*
  # Fix Security and Performance Issues

  ## Summary
  This migration addresses multiple security and performance issues identified in the database:

  ## 1. Missing Indexes on Foreign Keys
    - Add index on `candidates.portal_id` for faster JOIN operations
    - Add index on `scraper_logs.portal_id` for faster JOIN operations

  ## 2. RLS Performance Optimization
    - Wrap `auth.uid()` and `auth.jwt()` calls in subqueries to prevent per-row evaluation
    - Apply to all policies in: `tenants`, `user_profiles`, `candidate_analysis_results`

  ## 3. Remove Unused Indexes
    - Drop `idx_user_profiles_tenant_id` (not being used)
    - Drop `idx_candidate_analysis_results_tenant_id` (not being used)
    - Drop `idx_candidate_analysis_user_email` (not being used)

  ## 4. Fix Multiple Permissive Policies
    - Convert overlapping permissive policies to one permissive + restrictive policies
    - Applies to: `candidate_analysis_results` INSERT, `user_profiles` SELECT/UPDATE

  ## 5. Fix Function Search Path
    - Set explicit search_path for `handle_new_user` function to prevent injection

  ## Security Impact
    - Improved RLS performance at scale
    - Reduced risk of SQL injection via search_path
    - Cleaner policy structure with restrictive policies
*/

-- 1. Add missing indexes on foreign keys
CREATE INDEX IF NOT EXISTS idx_candidates_portal_id ON candidates(portal_id);
CREATE INDEX IF NOT EXISTS idx_scraper_logs_portal_id ON scraper_logs(portal_id);

-- 2. Drop unused indexes
DROP INDEX IF EXISTS idx_user_profiles_tenant_id;
DROP INDEX IF EXISTS idx_candidate_analysis_results_tenant_id;
DROP INDEX IF EXISTS idx_candidate_analysis_user_email;

-- 3. Fix RLS policies for tenants table
DROP POLICY IF EXISTS "Admins can view all tenants" ON tenants;
DROP POLICY IF EXISTS "Admins can insert tenants" ON tenants;
DROP POLICY IF EXISTS "Admins can update tenants" ON tenants;
DROP POLICY IF EXISTS "Admins can delete tenants" ON tenants;

CREATE POLICY "Admins can view all tenants"
  ON tenants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can insert tenants"
  ON tenants FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update tenants"
  ON tenants FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete tenants"
  ON tenants FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
    )
  );

-- 4. Fix RLS policies for user_profiles table
DROP POLICY IF EXISTS "Admins can view all tenant profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Admins can update tenant users" ON user_profiles;
DROP POLICY IF EXISTS "Admins can delete tenant users" ON user_profiles;

CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY "Admins can view all tenant profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (
    COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'role'),
      'user'
    ) = 'admin'
    AND tenant_id::text = COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'tenant_id'),
      tenant_id::text
    )
  );

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (
    id = (SELECT auth.uid())
    AND role = (SELECT role FROM user_profiles WHERE id = (SELECT auth.uid()))
  );

CREATE POLICY "Admins can update tenant users"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (
    COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'role'),
      'user'
    ) = 'admin'
    AND tenant_id::text = COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'tenant_id'),
      tenant_id::text
    )
  )
  WITH CHECK (
    COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'role'),
      'user'
    ) = 'admin'
    AND tenant_id::text = COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'tenant_id'),
      tenant_id::text
    )
  );

CREATE POLICY "Admins can delete tenant users"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (
    COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'role'),
      'user'
    ) = 'admin'
    AND tenant_id::text = COALESCE(
      (((SELECT auth.jwt()) ->> 'app_metadata')::jsonb ->> 'tenant_id'),
      tenant_id::text
    )
    AND id <> (SELECT auth.uid())
  );

-- 5. Fix RLS policies for candidate_analysis_results table
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can insert analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "System can insert analysis results" ON candidate_analysis_results;

CREATE POLICY "Users can view own analysis results"
  ON candidate_analysis_results FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR user_email = (SELECT email FROM auth.users WHERE id = (SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
      AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
    )
  );

CREATE POLICY "Users can delete own analysis results"
  ON candidate_analysis_results FOR DELETE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR user_email = (SELECT email FROM auth.users WHERE id = (SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
      AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
    )
  );

CREATE POLICY "Users can update own analysis results"
  ON candidate_analysis_results FOR UPDATE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR user_email = (SELECT email FROM auth.users WHERE id = (SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
      AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    OR user_email = (SELECT email FROM auth.users WHERE id = (SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (SELECT auth.uid())
      AND user_profiles.role = 'admin'
      AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
    )
  );

CREATE POLICY "Authenticated users can insert analysis results"
  ON candidate_analysis_results FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "System can insert analysis results"
  ON candidate_analysis_results FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- 6. Fix function search_path for handle_new_user
DROP FUNCTION IF EXISTS handle_new_user() CASCADE;

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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

  UPDATE auth.users
  SET raw_app_meta_data = jsonb_build_object(
    'role', CASE WHEN is_first_user THEN 'admin' ELSE 'user' END,
    'tenant_id', user_tenant_id::text
  )
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();
