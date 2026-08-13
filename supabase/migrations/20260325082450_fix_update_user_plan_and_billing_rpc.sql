/*
  # Fix update_user_plan and update_user_billing_period RPCs

  1. Changes
    - Both functions now read caller role from `user_profiles` table directly
      instead of relying solely on JWT app_metadata (which may be stale)
    - Superadmin can update any user
    - Admin can update users within their own tenant

  2. Security
    - SECURITY DEFINER to bypass RLS for the lookup
    - Role and tenant checks enforced
*/

CREATE OR REPLACE FUNCTION update_user_plan(target_user_id uuid, new_plan text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  caller_role text;
  caller_tenant_id uuid;
  target_tenant_id uuid;
  result json;
BEGIN
  SELECT role, tenant_id INTO caller_role, caller_tenant_id
  FROM user_profiles
  WHERE id = auth.uid();

  IF caller_role IS NULL THEN
    caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', 'user');
  END IF;

  SELECT tenant_id INTO target_tenant_id
  FROM user_profiles
  WHERE id = target_user_id;

  IF caller_role = 'superadmin' THEN
    NULL;
  ELSIF caller_role = 'admin' AND caller_tenant_id = target_tenant_id THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Insufficient permissions';
  END IF;

  UPDATE user_profiles
  SET plan_type = new_plan::text
  WHERE id = target_user_id;

  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_plan', new_plan
  ) INTO result;

  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION update_user_billing_period(target_user_id uuid, new_period text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  caller_role text;
  caller_tenant_id uuid;
  target_tenant_id uuid;
  result json;
BEGIN
  SELECT role, tenant_id INTO caller_role, caller_tenant_id
  FROM user_profiles
  WHERE id = auth.uid();

  IF caller_role IS NULL THEN
    caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', 'user');
  END IF;

  SELECT tenant_id INTO target_tenant_id
  FROM user_profiles
  WHERE id = target_user_id;

  IF caller_role = 'superadmin' THEN
    NULL;
  ELSIF caller_role = 'admin' AND caller_tenant_id = target_tenant_id THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Insufficient permissions';
  END IF;

  UPDATE user_profiles
  SET billing_period = new_period::text
  WHERE id = target_user_id;

  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_period', new_period
  ) INTO result;

  RETURN result;
END;
$$;
