/*
  # Revert to Original Handle New User Function

  1. Changes
    - Remove auto email confirmation
    - Keep original profile creation logic
    - Restore email confirmation requirement

  2. Security
    - Maintains SECURITY DEFINER privileges
    - Requires email confirmation before login

  3. Technical Details
    - User must confirm email before accessing the system
    - Profile created on signup but session only after confirmation
*/

-- Drop and recreate the original trigger function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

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

-- Recreate trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
