/*
  # Add User Roles System
  
  1. Changes
    - Add `role` column to user_profiles table
    - Default role is 'user'
    - Admin role allows access to admin panel
    - Add index for role filtering
  
  2. Security
    - Users can view their own role
    - Only admins can modify roles (future feature)
*/

-- Add role column to user_profiles
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS role text DEFAULT 'user' CHECK (role IN ('user', 'admin'));

-- Create index for role queries
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);

-- Update RLS policy to allow users to see their own role
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;

CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);
