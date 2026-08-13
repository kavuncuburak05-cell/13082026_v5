/*
  # Auto-confirm Email on Signup

  1. Changes
    - Update handle_new_user trigger to auto-confirm user email
    - Add tenant_id and user_count from metadata to user profile
    - This eliminates the need for manual email confirmation

  2. Security
    - Trigger runs with SECURITY DEFINER (elevated privileges)
    - Only affects new user creation
    - Cannot be exploited to confirm existing emails

  3. Technical Details
    - Updates auth.users.email_confirmed_at automatically
    - Sets confirmed_at timestamp
    - Extracts tenant_id and user_count from raw_user_meta_data
*/

-- Drop and recreate the trigger function with email confirmation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public, auth
LANGUAGE plpgsql
AS $$
BEGIN
  -- Auto-confirm email
  UPDATE auth.users
  SET 
    email_confirmed_at = NOW(),
    confirmed_at = NOW()
  WHERE id = NEW.id;

  -- Create user profile with all metadata
  INSERT INTO public.user_profiles (
    id, 
    email, 
    full_name, 
    plan_type, 
    subscription_status,
    tenant_id,
    user_count
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'plan_type', 'free'),
    'active',
    (NEW.raw_user_meta_data->>'tenant_id')::uuid,
    COALESCE((NEW.raw_user_meta_data->>'user_count')::integer, 1)
  );
  
  RETURN NEW;
END;
$$;

-- Recreate trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
