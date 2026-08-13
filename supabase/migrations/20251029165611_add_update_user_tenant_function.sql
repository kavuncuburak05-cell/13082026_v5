/*
  # Add function to update user tenant

  1. Problem
    - Superadmin cannot change user's tenant due to RLS policies
    - WITH CHECK clauses are blocking tenant updates

  2. Solution
    - Create SECURITY DEFINER function to bypass RLS
    - Only superadmin can change tenants
    - Function validates permissions before updating

  3. Security
    - Only superadmin role can execute the function
    - Validates target tenant exists and is active
*/

-- Function to update user tenant (superadmin only)
CREATE OR REPLACE FUNCTION update_user_tenant(
  target_user_id uuid,
  new_tenant_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  tenant_exists boolean;
  tenant_active boolean;
  result json;
BEGIN
  -- Get caller's role from JWT
  caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', 'user');

  -- Only superadmin can change tenants
  IF caller_role != 'superadmin' THEN
    RAISE EXCEPTION 'Unauthorized: Only superadmin can change user tenants';
  END IF;

  -- Validate target tenant exists and is active
  SELECT EXISTS(SELECT 1 FROM tenants WHERE id = new_tenant_id), 
         COALESCE((SELECT is_active FROM tenants WHERE id = new_tenant_id), false)
  INTO tenant_exists, tenant_active;

  IF NOT tenant_exists THEN
    RAISE EXCEPTION 'Target tenant does not exist';
  END IF;

  IF NOT tenant_active THEN
    RAISE EXCEPTION 'Target tenant is not active';
  END IF;

  -- Update the tenant
  UPDATE user_profiles
  SET tenant_id = new_tenant_id
  WHERE id = target_user_id;

  -- Return success
  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_tenant_id', new_tenant_id
  ) INTO result;

  RETURN result;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION update_user_tenant TO authenticated;
