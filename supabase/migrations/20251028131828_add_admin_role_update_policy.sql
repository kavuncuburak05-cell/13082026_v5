/*
  # Add Admin Role Update Policy

  1. Changes
    - Add RLS policy to allow only admins to update user roles
    - Ensures regular users cannot escalate their own privileges
    - Admins cannot change their own role (prevents accidental lockout)

  2. Security
    - Only users with role='admin' can update roles
    - Users cannot update their own role
    - All role changes are restricted to admin users only
*/

-- Allow admins to update any user profile (including role changes)
-- But prevent admins from changing their own role
CREATE POLICY "Admins can update other users profiles"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles AS admin_check
      WHERE admin_check.id = auth.uid()
      AND admin_check.role = 'admin'
    )
    AND auth.uid() != user_profiles.id
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles AS admin_check
      WHERE admin_check.id = auth.uid()
      AND admin_check.role = 'admin'
    )
    AND auth.uid() != user_profiles.id
  );
