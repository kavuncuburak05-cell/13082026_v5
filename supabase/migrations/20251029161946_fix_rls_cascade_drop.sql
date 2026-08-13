/*
  # Fix RLS - Cascade Drop and Recreate

  1. Problem
    - Cannot drop is_admin() function due to policy dependencies
    - Need to drop policies first, then function

  2. Solution
    - Drop all policies first
    - Drop the is_admin() function
    - Recreate policies without cross-schema queries
    - Use only user_profiles table for role checking

  3. Security
    - Users see own results by user_id or user_email
    - Admins see all results via user_profiles.role check
    - No auth.users access needed
*/

-- Step 1: Drop all policies first
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can update own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete own analysis results" ON candidate_analysis_results;

-- Step 2: Now we can drop the function
DROP FUNCTION IF EXISTS is_admin() CASCADE;

-- Step 3: Create new SELECT policy
CREATE POLICY "Users can view own analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR
    user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin' LIMIT 1)
  );

-- Step 4: Create UPDATE policy
CREATE POLICY "Users can update own analysis results"
  ON candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR
    user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin' LIMIT 1)
  )
  WITH CHECK (
    user_id = auth.uid()
    OR
    user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin' LIMIT 1)
  );

-- Step 5: Create DELETE policy
CREATE POLICY "Users can delete own analysis results"
  ON candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR
    user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
    OR
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin' LIMIT 1)
  );

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_user_profiles_id_role 
  ON user_profiles(id, role);

CREATE INDEX IF NOT EXISTS idx_user_profiles_id_email
  ON user_profiles(id, email);
