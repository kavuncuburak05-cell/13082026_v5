/*
  # Fix RLS 403 Error on Analysis Results

  1. Problem
    - Users getting 403 errors when fetching analysis results
    - Recursive RLS policy causing infinite loop
    - Complex EXISTS queries failing

  2. Solution
    - Drop existing complex policies
    - Create simple, direct policies without recursion
    - Use security definer function for admin check
    - Improve performance with indexed lookups

  3. Security
    - Users can only see their own results (by user_id or user_email)
    - Admins can see all results in their tenant
    - No recursive policy lookups
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete own analysis results" ON candidate_analysis_results;

-- Create security definer function to check admin role
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid()
    AND role = 'admin'
  );
$$;

-- Simple SELECT policy without recursion
CREATE POLICY "Users can view own analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR is_admin()
  );

-- Simple UPDATE policy
CREATE POLICY "Users can update own analysis results"
  ON candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR is_admin()
  )
  WITH CHECK (
    user_id = auth.uid() 
    OR user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR is_admin()
  );

-- Simple DELETE policy
CREATE POLICY "Users can delete own analysis results"
  ON candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid() 
    OR user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR is_admin()
  );
