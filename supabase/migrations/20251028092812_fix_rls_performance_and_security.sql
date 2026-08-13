/*
  # Fix RLS Performance and Security Issues

  1. RLS Policy Optimization
    - Update all RLS policies to use (select auth.uid()) instead of auth.uid()
    - This prevents re-evaluation for each row and improves query performance at scale

  2. Function Security
    - Add SECURITY DEFINER and explicit search_path to functions
    - Prevents role mutable search_path vulnerabilities

  3. Index Cleanup
    - Remove unused indexes to reduce maintenance overhead
    - Indexes: idx_candidates_portal_id, idx_candidates_skills, idx_scraper_logs_portal_id, idx_scraper_logs_status
*/

-- Drop and recreate RLS policies with optimized auth.uid() calls
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;

CREATE POLICY "Users can view own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- Fix function search_path mutability
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION set_plan_limits()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.plan_type = 'free' THEN
    NEW.cv_analyses_limit := 5;
  ELSIF NEW.plan_type = 'basic' THEN
    NEW.cv_analyses_limit := 50;
  ELSIF NEW.plan_type = 'plus' THEN
    NEW.cv_analyses_limit := 999999;
  END IF;
  RETURN NEW;
END;
$$;

-- Drop unused indexes if they exist
DROP INDEX IF EXISTS idx_candidates_portal_id;
DROP INDEX IF EXISTS idx_candidates_skills;
DROP INDEX IF EXISTS idx_scraper_logs_portal_id;
DROP INDEX IF EXISTS idx_scraper_logs_status;
