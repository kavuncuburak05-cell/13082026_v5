/*
  # Fix update_user_role RPC to use user_profiles as fallback

  1. Changes
    - Recreate `update_user_role` function to check `user_profiles` table
      directly instead of relying solely on JWT app_metadata
    - JWT metadata may be stale if the user hasn't refreshed their session
    - Now checks both JWT metadata AND user_profiles for role verification
    - Superadmin can update any user's role
    - Admin can update roles within their own tenant (but not to superadmin)

  2. Security
    - SECURITY DEFINER to bypass RLS for the role lookup
    - Only superadmin can assign superadmin role
    - Admin can assign user/admin roles within same tenant
*/

CREATE OR REPLACE FUNCTION update_user_role(target_user_id uuid, new_role text)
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

  IF new_role = 'superadmin' AND caller_role != 'superadmin' THEN
    RAISE EXCEPTION 'Unauthorized: Only superadmin can assign superadmin role';
  END IF;

  IF caller_role = 'superadmin' THEN
    NULL;
  ELSIF caller_role = 'admin' AND caller_tenant_id = target_tenant_id THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Unauthorized: Insufficient permissions to change user roles';
  END IF;

  UPDATE user_profiles
  SET role = new_role::text
  WHERE id = target_user_id;

  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_role', new_role
  ) INTO result;

  RETURN result;
END;
$$;
