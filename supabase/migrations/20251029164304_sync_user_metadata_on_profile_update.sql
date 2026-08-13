/*
  # Sync user metadata on profile update

  1. Problem
    - When admin changes user role, plan, or billing period, the JWT token is not updated
    - Users must log out and log back in to see changes
    - RLS policies check JWT metadata which is stale

  2. Solution
    - Create trigger to automatically update auth.users.raw_app_meta_data
    - This ensures JWT tokens contain latest role and tenant info on next request
    
  3. Security
    - Only updates metadata, doesn't change authentication
    - Maintains consistency between user_profiles and auth.users
*/

-- Create function to sync metadata when profile is updated
CREATE OR REPLACE FUNCTION public.sync_user_metadata()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Update auth.users raw_app_meta_data when role or tenant changes
  UPDATE auth.users
  SET 
    raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || 
    jsonb_build_object(
      'role', NEW.role,
      'tenant_id', NEW.tenant_id::text,
      'plan_type', NEW.plan_type,
      'billing_period', NEW.billing_period
    )
  WHERE id = NEW.id;
  
  RETURN NEW;
END;
$$;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS sync_user_metadata_trigger ON user_profiles;

-- Create trigger on user_profiles UPDATE
CREATE TRIGGER sync_user_metadata_trigger
  AFTER UPDATE ON user_profiles
  FOR EACH ROW
  WHEN (
    OLD.role IS DISTINCT FROM NEW.role OR
    OLD.tenant_id IS DISTINCT FROM NEW.tenant_id OR
    OLD.plan_type IS DISTINCT FROM NEW.plan_type OR
    OLD.billing_period IS DISTINCT FROM NEW.billing_period
  )
  EXECUTE FUNCTION public.sync_user_metadata();

-- Also ensure existing users have their metadata synced
UPDATE auth.users au
SET raw_app_meta_data = COALESCE(au.raw_app_meta_data, '{}'::jsonb) || 
  jsonb_build_object(
    'role', up.role,
    'tenant_id', up.tenant_id::text,
    'plan_type', up.plan_type,
    'billing_period', up.billing_period
  )
FROM user_profiles up
WHERE au.id = up.id;
