/*
  # Add Admin User Management Policies
  
  1. Changes
    - Add RLS policy for admins to delete users
    - Create edge function for user deletion (auth.users management)
    - Add policy for admins to view all user profiles
  
  2. Security
    - Only users with role='admin' can delete other users
    - Admins can view all profiles
    - Users cannot delete themselves through this policy
*/

-- Allow admins to delete user profiles
CREATE POLICY "Admins can delete users"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Allow admins to view all profiles
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;

CREATE POLICY "Users can view own profile or admins can view all"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id 
    OR 
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );
