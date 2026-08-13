/*
  # Create User-Level Permission System

  1. New Tables
    - `user_permissions`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `user_id` (uuid, FK to auth.users)
      - `permission_key` (text): same keys as role_permissions (e.g., 'sanalyzer.dashboard.view')
      - `allowed` (boolean): whether this permission is allowed for this specific user
      - Unique constraint on (user_id, permission_key)

  2. Modified Tables
    - `user_profiles`
      - `custom_role_id` (uuid, nullable FK to custom_roles): links user to a custom role

  3. Security
    - RLS enabled on user_permissions
    - Admins can manage permissions for users in their tenant
    - Users can read their own permissions

  4. Notes
    - User-level permissions OVERRIDE role-level permissions
    - If a user has no user_permission entry for a key, the role permission applies
    - If a user has a user_permission entry, that takes precedence
*/

CREATE TABLE IF NOT EXISTS user_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  permission_key text NOT NULL,
  allowed boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, permission_key)
);

ALTER TABLE user_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view user permissions in their tenant"
  ON user_permissions FOR SELECT
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Users can view own permissions"
  ON user_permissions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can create user permissions"
  ON user_permissions FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can update user permissions"
  ON user_permissions FOR UPDATE
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  )
  WITH CHECK (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can delete user permissions"
  ON user_permissions FOR DELETE
  TO authenticated
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'custom_role_id'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN custom_role_id uuid REFERENCES custom_roles(id) ON DELETE SET NULL DEFAULT NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_user_permissions_user_id ON user_permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_permissions_tenant_id ON user_permissions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_custom_role_id ON user_profiles(custom_role_id);