/*
  # Fix Handle New User Function - Add Tenant Support

  1. Changes
    - Add tenant_id to profile creation
    - Add user_count to profile creation
    - Handle NULL values gracefully with defaults

  2. Security
    - Maintains SECURITY DEFINER privileges
    - No email auto-confirmation

  3. Technical Details
    - Uses sainovasyon as default tenant
    - Sets user_count to 1 if not provided
*/

-- Drop and recreate the trigger function with tenant support
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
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

  -- Create user profile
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
    RAISE LOG 'Error in handle_new_user: % (SQLSTATE: %)', SQLERRM, SQLSTATE;
    RETURN NEW;
END;
$$;

-- Recreate trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
