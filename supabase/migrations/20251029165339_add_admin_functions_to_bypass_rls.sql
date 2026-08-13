/*
  # Add admin functions to bypass RLS

  1. Problem
    - RLS policies are blocking superadmin updates due to JWT metadata issues
    - WITH CHECK clauses are rejecting valid superadmin operations

  2. Solution
    - Create SECURITY DEFINER functions that bypass RLS
    - Superadmin and admin can call these functions
    - Functions validate permissions in application logic

  3. Functions
    - update_user_role: Update any user's role
    - update_user_plan: Update any user's plan
    - update_user_billing_period: Update any user's billing period
*/

-- Function to update user role (superadmin only)
CREATE OR REPLACE FUNCTION update_user_role(
  target_user_id uuid,
  new_role text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  result json;
BEGIN
  -- Get caller's role from JWT
  caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', 'user');

  -- Only superadmin can change roles
  IF caller_role != 'superadmin' THEN
    RAISE EXCEPTION 'Unauthorized: Only superadmin can change user roles';
  END IF;

  -- Update the role
  UPDATE user_profiles
  SET role = new_role::text
  WHERE id = target_user_id;

  -- Return success
  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_role', new_role
  ) INTO result;

  RETURN result;
END;
$$;

-- Function to update user plan (superadmin and admin)
CREATE OR REPLACE FUNCTION update_user_plan(
  target_user_id uuid,
  new_plan text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  caller_tenant_id text;
  target_tenant_id text;
  result json;
BEGIN
  -- Get caller's role and tenant from JWT
  caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', 'user');
  caller_tenant_id := auth.jwt() -> 'app_metadata' ->> 'tenant_id';

  -- Get target user's tenant
  SELECT tenant_id::text INTO target_tenant_id
  FROM user_profiles
  WHERE id = target_user_id;

  -- Check permissions
  IF caller_role = 'superadmin' THEN
    -- Superadmin can update anyone
    NULL;
  ELSIF caller_role = 'admin' AND caller_tenant_id = target_tenant_id THEN
    -- Admin can update users in same tenant
    NULL;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Insufficient permissions';
  END IF;

  -- Update the plan
  UPDATE user_profiles
  SET plan_type = new_plan::text
  WHERE id = target_user_id;

  -- Return success
  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_plan', new_plan
  ) INTO result;

  RETURN result;
END;
$$;

-- Function to update user billing period (superadmin and admin)
CREATE OR REPLACE FUNCTION update_user_billing_period(
  target_user_id uuid,
  new_period text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  caller_tenant_id text;
  target_tenant_id text;
  result json;
BEGIN
  -- Get caller's role and tenant from JWT
  caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', 'user');
  caller_tenant_id := auth.jwt() -> 'app_metadata' ->> 'tenant_id';

  -- Get target user's tenant
  SELECT tenant_id::text INTO target_tenant_id
  FROM user_profiles
  WHERE id = target_user_id;

  -- Check permissions
  IF caller_role = 'superadmin' THEN
    -- Superadmin can update anyone
    NULL;
  ELSIF caller_role = 'admin' AND caller_tenant_id = target_tenant_id THEN
    -- Admin can update users in same tenant
    NULL;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Insufficient permissions';
  END IF;

  -- Update the billing period
  UPDATE user_profiles
  SET billing_period = new_period::text
  WHERE id = target_user_id;

  -- Return success
  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_period', new_period
  ) INTO result;

  RETURN result;
END;
$$;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION update_user_role TO authenticated;
GRANT EXECUTE ON FUNCTION update_user_plan TO authenticated;
GRANT EXECUTE ON FUNCTION update_user_billing_period TO authenticated;
