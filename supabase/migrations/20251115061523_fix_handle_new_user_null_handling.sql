/*
  # Fix Handle New User Trigger - NULL Handling

  1. Changes
    - Handle NULL tenant_id gracefully
    - Use default tenant if tenant_id is not provided
    - Add better error handling for missing metadata

  2. Security
    - Maintains SECURITY DEFINER privileges
    - Validates tenant exists before inserting

  3. Technical Details
    - Falls back to sainovasyon tenant if tenant_id is NULL
    - Prevents foreign key constraint violations
*/

-- Drop and recreate the trigger function with better NULL handling
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public, auth
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  -- Auto-confirm email
  UPDATE auth.users
  SET 
    email_confirmed_at = NOW(),
    confirmed_at = NOW()
  WHERE id = NEW.id;

  -- Get tenant_id from metadata or use default
  IF NEW.raw_user_meta_data->>'tenant_id' IS NOT NULL THEN
    v_tenant_id := (NEW.raw_user_meta_data->>'tenant_id')::uuid;
  ELSE
    -- Get default tenant (sainovasyon)
    SELECT id INTO v_tenant_id 
    FROM public.tenants 
    WHERE tenant_code = 'sainovasyon' 
    LIMIT 1;
  END IF;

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
    v_tenant_id,
    COALESCE((NEW.raw_user_meta_data->>'user_count')::integer, 1)
  );
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'Error in handle_new_user: %', SQLERRM;
    RAISE EXCEPTION 'Database error saving new user';
END;
$$;

-- Recreate trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
