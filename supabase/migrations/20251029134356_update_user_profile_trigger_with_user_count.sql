/*
  # Update user profile creation trigger to include user_count

  1. Changes
    - Update handle_new_user() function to include user_count field
    - Extract user_count from raw_user_meta_data during signup
    - Default to 1 if not specified
  
  2. Purpose
    - Ensure user_count is properly set during user registration
    - Support multi-user subscription calculations
    - Enable accurate revenue tracking per subscription
*/

-- Drop and recreate the function with user_count support
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, full_name, plan_type, subscription_status, user_count)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'plan_type', 'free'),
    'active',
    COALESCE((NEW.raw_user_meta_data->>'user_count')::integer, 1)
  );
  RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();