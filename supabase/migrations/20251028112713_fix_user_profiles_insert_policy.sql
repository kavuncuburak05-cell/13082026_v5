/*
  # Fix User Profile Creation During Signup

  1. Changes
    - Update INSERT policy on user_profiles to allow profile creation during signup
    - The user is authenticated during the signup process, but we need to allow
      the profile to be created immediately after the auth user is created
  
  2. Security
    - Policy ensures users can only create their own profile (id must match auth.uid())
    - Profile can only be inserted once during signup
  
  3. Technical Details
    - During signUp, the user is immediately authenticated after account creation
    - The INSERT happens in the same session, so auth.uid() is available
    - This fixes the "new row violates row-level security policy" error
*/

-- Drop the existing INSERT policy
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;

-- Create a new INSERT policy that works during signup
CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);
