/*
  # Update handle_new_user trigger to support tenant assignment

  1. Changes
    - Update handle_new_user() function to extract tenant_id from metadata
    - Support tenant assignment during user creation
    - Maintain backward compatibility with existing signup flow
  
  2. Purpose
    - Automatically assign users to correct tenant during registration
    - Ensure tenant_id is properly set for all new users
    - Support multi-tenant architecture from signup
*/

-- Drop and recreate the function with tenant support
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
  -- Get tenant_id from metadata or default to sainovasyon
  IF NEW.raw_user_meta_data->>'tenant_id' IS NOT NULL THEN
    v_tenant_id := (NEW.raw_user_meta_data->>'tenant_id')::uuid;
  ELSE
    -- Default to sainovasyon tenant
    v_tenant_id := (SELECT id FROM tenants WHERE tenant_code = 'sainovasyon' LIMIT 1);
  END IF;

  INSERT INTO public.user_profiles (id, email, full_name, plan_type, subscription_status, user_count, tenant_id)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'plan_type', 'free'),
    'active',
    COALESCE((NEW.raw_user_meta_data->>'user_count')::integer, 1),
    v_tenant_id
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