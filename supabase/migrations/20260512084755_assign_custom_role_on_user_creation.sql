/*
  # Assign custom_role_id on user creation

  1. Changes
    - Updates `handle_new_user` trigger function to automatically assign
      the matching system custom_role_id (defaults to 'user' base_role)
      when a new user profile is created

  2. Purpose
    - New users are immediately linked to their tenant's "Kullanici" system role
    - Role Management permission changes will apply to new users from day one
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
  v_custom_role_id uuid;
BEGIN
  -- Get tenant_id from metadata or use default
  IF NEW.raw_user_meta_data->>'tenant_id' IS NOT NULL THEN
    v_tenant_id := (NEW.raw_user_meta_data->>'tenant_id')::uuid;
  ELSE
    SELECT id INTO v_tenant_id 
    FROM public.tenants 
    WHERE tenant_code = 'sainovasyon' 
    LIMIT 1;
  END IF;

  -- Find the default "user" system role for this tenant
  SELECT id INTO v_custom_role_id
  FROM public.custom_roles
  WHERE tenant_id = v_tenant_id
    AND base_role = 'user'
    AND is_system = true
  LIMIT 1;

  -- Create user profile
  INSERT INTO public.user_profiles (
    id, 
    email, 
    full_name, 
    plan_type, 
    subscription_status,
    tenant_id,
    user_count,
    custom_role_id
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'plan_type', 'free'),
    'active',
    v_tenant_id,
    COALESCE((NEW.raw_user_meta_data->>'user_count')::integer, 1),
    v_custom_role_id
  );

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'Error in handle_new_user: % (SQLSTATE: %)', SQLERRM, SQLSTATE;
    RETURN NEW;
END;
$$;
