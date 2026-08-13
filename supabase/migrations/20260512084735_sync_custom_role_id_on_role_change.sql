/*
  # Sync custom_role_id when user role changes

  1. Changes
    - Updates `update_user_role` RPC function to also set `custom_role_id`
      to the matching system role in the user's tenant when role changes
    - Creates a trigger on `user_profiles` that automatically syncs `custom_role_id`
      whenever the `role` column is updated (backup mechanism)

  2. Purpose
    - Ensures role permission changes in Role Management immediately apply to users
    - When admin changes a user's role (user/admin/superadmin), the user is automatically
      linked to the correct custom_role entry for their tenant
    - This is the missing link between the AdminPanel role dropdown and the Role Management
      permission system
*/

-- Update the update_user_role function to also set custom_role_id
CREATE OR REPLACE FUNCTION public.update_user_role(target_user_id uuid, new_role text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  caller_role text;
  caller_tenant_id uuid;
  target_tenant_id uuid;
  matching_role_id uuid;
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

  -- Find the matching system custom_role for the new role in the user's tenant
  SELECT id INTO matching_role_id
  FROM custom_roles
  WHERE tenant_id = target_tenant_id
    AND base_role = new_role
    AND is_system = true
  LIMIT 1;

  UPDATE user_profiles
  SET role = new_role::text,
      custom_role_id = matching_role_id
  WHERE id = target_user_id;

  SELECT json_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_role', new_role
  ) INTO result;

  RETURN result;
END;
$$;

-- Create trigger to auto-sync custom_role_id when role changes via any path
CREATE OR REPLACE FUNCTION public.sync_custom_role_on_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  matching_role_id uuid;
BEGIN
  -- Only run if role actually changed
  IF OLD.role IS DISTINCT FROM NEW.role THEN
    SELECT id INTO matching_role_id
    FROM custom_roles
    WHERE tenant_id = NEW.tenant_id
      AND base_role = NEW.role
      AND is_system = true
    LIMIT 1;

    IF matching_role_id IS NOT NULL THEN
      NEW.custom_role_id := matching_role_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'sync_custom_role_on_role_update'
  ) THEN
    CREATE TRIGGER sync_custom_role_on_role_update
      BEFORE UPDATE ON public.user_profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_custom_role_on_role_change();
  END IF;
END $$;
