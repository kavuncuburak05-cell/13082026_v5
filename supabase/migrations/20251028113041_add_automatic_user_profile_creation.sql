/*
  # Add Automatic User Profile Creation

  1. Changes
    - Create a database trigger function to automatically create user profile
    - Trigger runs after a new user is created in auth.users
    - This eliminates the RLS policy violation during signup
  
  2. Security
    - Trigger runs with elevated privileges (bypasses RLS)
    - Only creates profile for new users, cannot modify existing ones
    - Profile is created with secure defaults
  
  3. Technical Details
    - Uses PostgreSQL trigger on auth.users table
    - Automatically inserts into user_profiles with default values
    - Handles the timing issue where user isn't yet authenticated during signup
*/

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, full_name, plan_type, subscription_status)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'plan_type', 'free'),
    'active'
  );
  RETURN NEW;
END;
$$;

-- Create trigger on auth.users table
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Update the INSERT policy to prevent manual inserts (trigger handles it)
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;

CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (false);
