/*
  # Create RPC function to list tenant users

  1. New Function
    - `get_tenant_users(p_tenant_id uuid)` returns id, email, full_name for all users in the tenant
    - Uses SECURITY DEFINER to bypass RLS so all tenant members can see each other
    - Validates that the calling user belongs to the requested tenant

  2. Security
    - Only returns users from the caller's own tenant
    - Returns minimal data (id, email, full_name) - no sensitive fields
*/

CREATE OR REPLACE FUNCTION get_tenant_users(p_tenant_id uuid)
RETURNS TABLE (
  id uuid,
  email text,
  full_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_tenant_id != get_user_tenant(auth.uid()) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT up.id, up.email, up.full_name
  FROM user_profiles up
  WHERE up.tenant_id = p_tenant_id
  ORDER BY up.full_name NULLS LAST, up.email;
END;
$$;