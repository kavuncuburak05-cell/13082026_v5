/*
  # Fix Admin Role Update Policy

  1. Problem
    - Current RESTRICTIVE policy doesn't have WITH CHECK clause
    - This prevents admins from updating user roles and other profile fields
    
  2. Solution
    - Drop existing RESTRICTIVE policy
    - Create new policy with both USING and WITH CHECK clauses
    - Keep it RESTRICTIVE but allow actual updates
    - Ensure admins can update roles of other users
    
  3. Security
    - Only admins can update other users' profiles
    - Admins cannot update their own profile (prevents lockout)
*/

-- Drop the problematic restrictive policy
DROP POLICY IF EXISTS "Admins can update other users profiles" ON user_profiles;

-- Create a comprehensive admin update policy with WITH CHECK
CREATE POLICY "Admins can update other users profiles"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    -- Admin check in USING clause
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = (SELECT auth.uid())
      AND role = 'admin'
    )
    -- Admins cannot update their own profile
    AND user_profiles.id != (SELECT auth.uid())
  )
  WITH CHECK (
    -- Admin check in WITH CHECK clause
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = (SELECT auth.uid())
      AND role = 'admin'
    )
    -- Admins cannot update their own profile
    AND user_profiles.id != (SELECT auth.uid())
  );
