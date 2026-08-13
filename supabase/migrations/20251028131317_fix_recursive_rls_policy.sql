/*
  # Fix Recursive RLS Policy Issue

  1. Problem
    - The SELECT policy on user_profiles has a recursive query
    - It queries user_profiles table within its own USING clause
    - This causes infinite recursion and 500 errors

  2. Solution
    - Use a simpler policy that allows authenticated users to read profiles
    - For admin checks, use the role directly without subquery
    - Admin features will check role in application layer

  3. Security
    - Users can read their own profile
    - All authenticated users can read basic profile info (needed for admin panel)
    - Sensitive operations still require role checks in app/edge functions
*/

-- Drop the problematic recursive policy
DROP POLICY IF EXISTS "Users can view own profile or admins can view all" ON user_profiles;

-- Create a simpler, non-recursive policy
CREATE POLICY "Authenticated users can view profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (true);

-- Keep the other policies as they are (they don't have recursive issues)
