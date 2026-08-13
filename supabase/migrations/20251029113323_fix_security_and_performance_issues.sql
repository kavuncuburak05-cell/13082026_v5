/*
  # Fix Security and Performance Issues
  
  1. Changes
    - Add missing index for user_id foreign key
    - Optimize RLS policies with (select auth.uid()) to prevent re-evaluation
    - Remove unused indexes
    - Fix function search path
    - Convert multiple permissive policies to use USING and WITH CHECK properly
    
  2. Security
    - Maintain same security model with optimized performance
    - Fix RLS policy re-evaluation issues
    - Ensure function security with immutable search path
*/

-- Fix function search path
DROP FUNCTION IF EXISTS get_current_user_id();

-- Add missing index for user_id foreign key (if not exists)
CREATE INDEX IF NOT EXISTS idx_candidate_analysis_results_user_id 
  ON candidate_analysis_results(user_id);

-- Drop unused indexes
DROP INDEX IF EXISTS idx_candidates_portal_id;
DROP INDEX IF EXISTS idx_scraper_logs_portal_id;

-- Drop existing policies to recreate with optimized versions
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can insert own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Admins can view all analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Admins can delete all analysis results" ON candidate_analysis_results;

-- Optimized SELECT policy: Users can view their own results OR if they're admin
CREATE POLICY "Users can view analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (select auth.uid())
      AND user_profiles.role = 'admin'
    )
  );

-- Optimized INSERT policy: Users can insert their own results
CREATE POLICY "Users can insert analysis results"
  ON candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

-- Optimized DELETE policy: Users can delete their own results OR if they're admin
CREATE POLICY "Users can delete analysis results"
  ON candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = (select auth.uid())
      AND user_profiles.role = 'admin'
    )
  );

-- Optimize user_profiles policies to avoid multiple permissive policies
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Admins can update other users profiles" ON user_profiles;

-- Single UPDATE policy with both conditions
CREATE POLICY "Users can update profiles"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    (select auth.uid()) = id
    OR
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = (select auth.uid())
      AND up.role = 'admin'
    )
  )
  WITH CHECK (
    (select auth.uid()) = id
    OR
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = (select auth.uid())
      AND up.role = 'admin'
    )
  );
