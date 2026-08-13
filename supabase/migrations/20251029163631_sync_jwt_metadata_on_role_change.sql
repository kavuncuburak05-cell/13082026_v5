/*
  # Sync JWT metadata when user role changes

  1. Changes
    - Create trigger to sync auth.users.raw_app_meta_data when user_profiles.role changes
    - Ensures JWT always has correct role and tenant_id
    - Prevents infinite recursion issues with RLS policies
  
  2. Security
    - Maintains data consistency between user_profiles and auth.users
    - JWT-based RLS policies will work correctly
*/

-- Function to sync role changes to JWT metadata
CREATE OR REPLACE FUNCTION sync_user_role_to_jwt()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the auth.users raw_app_meta_data when role or tenant changes
  UPDATE auth.users
  SET raw_app_meta_data = jsonb_set(
    jsonb_set(
      COALESCE(raw_app_meta_data, '{}'::jsonb),
      '{role}',
      to_jsonb(NEW.role)
    ),
    '{tenant_id}',
    to_jsonb(NEW.tenant_id::text)
  )
  WHERE id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS sync_role_to_jwt_trigger ON user_profiles;

-- Create trigger on user_profiles
CREATE TRIGGER sync_role_to_jwt_trigger
  AFTER INSERT OR UPDATE OF role, tenant_id
  ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION sync_user_role_to_jwt();
