/*
  # Create Custom Roles and Permissions System

  1. New Tables
    - `custom_roles`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `name` (text, role name e.g. "Takım Lideri")
      - `description` (text, role description)
      - `base_role` (text, underlying system role: user, admin, superadmin)
      - `is_system` (boolean, whether this is a built-in role that cannot be deleted)
      - `color` (text, badge color for UI)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `role_permissions`
      - `id` (uuid, primary key)
      - `role_id` (uuid, FK to custom_roles)
      - `permission_key` (text, e.g. "users.view", "agents.create")
      - `allowed` (boolean, default true)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Admins can view roles in their tenant
    - Superadmins can manage all roles
    - Only admins and superadmins can manage roles in their tenant

  3. Default Data
    - Seed default system roles for each existing tenant
*/

-- Create custom_roles table
CREATE TABLE IF NOT EXISTS custom_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  description text DEFAULT '',
  base_role text NOT NULL DEFAULT 'user' CHECK (base_role IN ('user', 'admin', 'superadmin')),
  is_system boolean DEFAULT false,
  color text DEFAULT 'slate',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, name)
);

ALTER TABLE custom_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view roles in their tenant"
  ON custom_roles FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Superadmins can insert roles"
  ON custom_roles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'superadmin'
    )
    OR
    (
      tenant_id IN (
        SELECT up.tenant_id FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role = 'admin'
      )
    )
  );

CREATE POLICY "Admins can update roles in their tenant"
  ON custom_roles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'superadmin'
    )
    OR
    (
      tenant_id IN (
        SELECT up.tenant_id FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role = 'admin'
      )
      AND is_system = false
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'superadmin'
    )
    OR
    (
      tenant_id IN (
        SELECT up.tenant_id FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role = 'admin'
      )
    )
  );

CREATE POLICY "Admins can delete non-system roles in their tenant"
  ON custom_roles FOR DELETE
  TO authenticated
  USING (
    is_system = false
    AND (
      EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role = 'superadmin'
      )
      OR
      tenant_id IN (
        SELECT up.tenant_id FROM user_profiles up
        WHERE up.id = auth.uid()
        AND up.role = 'admin'
      )
    )
  );

-- Create role_permissions table
CREATE TABLE IF NOT EXISTS role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL REFERENCES custom_roles(id) ON DELETE CASCADE,
  permission_key text NOT NULL,
  allowed boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE(role_id, permission_key)
);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view permissions for roles in their tenant"
  ON role_permissions FOR SELECT
  TO authenticated
  USING (
    role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can insert permissions for roles in their tenant"
  ON role_permissions FOR INSERT
  TO authenticated
  WITH CHECK (
    role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update permissions for roles in their tenant"
  ON role_permissions FOR UPDATE
  TO authenticated
  USING (
    role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete permissions for roles in their tenant"
  ON role_permissions FOR DELETE
  TO authenticated
  USING (
    role_id IN (
      SELECT cr.id FROM custom_roles cr
      JOIN user_profiles up ON up.tenant_id = cr.tenant_id
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_custom_roles_tenant_id ON custom_roles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_key ON role_permissions(permission_key);

-- Seed default system roles for all existing tenants
INSERT INTO custom_roles (tenant_id, name, description, base_role, is_system, color)
SELECT t.id, 'Kullanıcı', 'Standart kullanıcı rolü - temel erişim', 'user', true, 'slate'
FROM tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM custom_roles cr WHERE cr.tenant_id = t.id AND cr.name = 'Kullanıcı'
);

INSERT INTO custom_roles (tenant_id, name, description, base_role, is_system, color)
SELECT t.id, 'Yönetici', 'Yönetici rolü - tenant içi tam erişim', 'admin', true, 'red'
FROM tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM custom_roles cr WHERE cr.tenant_id = t.id AND cr.name = 'Yönetici'
);

INSERT INTO custom_roles (tenant_id, name, description, base_role, is_system, color)
SELECT t.id, 'Süper Yönetici', 'Süper yönetici rolü - tüm sisteme tam erişim', 'superadmin', true, 'amber'
FROM tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM custom_roles cr WHERE cr.tenant_id = t.id AND cr.name = 'Süper Yönetici'
);

-- Seed default permissions for system roles
DO $$
DECLARE
  role_rec RECORD;
  perm_key TEXT;
  all_permissions TEXT[] := ARRAY[
    'users.view', 'users.create', 'users.edit', 'users.delete',
    'agents.view', 'agents.create', 'agents.edit', 'agents.delete',
    'analytics.view', 'analytics.export',
    'conversations.view', 'conversations.delete',
    'knowledge_base.view', 'knowledge_base.upload', 'knowledge_base.delete',
    'videos.view', 'videos.create', 'videos.delete',
    'crm.view', 'crm.create', 'crm.edit', 'crm.delete',
    'data_miner.view', 'data_miner.run',
    'analysis.view', 'analysis.create', 'analysis.delete',
    'appointments.view', 'appointments.create', 'appointments.edit',
    'settings.view', 'settings.edit',
    'api_keys.view', 'api_keys.manage',
    'roles.view', 'roles.manage'
  ];
  user_permissions TEXT[] := ARRAY[
    'agents.view',
    'analytics.view',
    'conversations.view',
    'knowledge_base.view',
    'videos.view',
    'crm.view',
    'data_miner.view',
    'analysis.view', 'analysis.create',
    'appointments.view',
    'settings.view'
  ];
  admin_permissions TEXT[] := ARRAY[
    'users.view', 'users.create', 'users.edit', 'users.delete',
    'agents.view', 'agents.create', 'agents.edit', 'agents.delete',
    'analytics.view', 'analytics.export',
    'conversations.view', 'conversations.delete',
    'knowledge_base.view', 'knowledge_base.upload', 'knowledge_base.delete',
    'videos.view', 'videos.create', 'videos.delete',
    'crm.view', 'crm.create', 'crm.edit', 'crm.delete',
    'data_miner.view', 'data_miner.run',
    'analysis.view', 'analysis.create', 'analysis.delete',
    'appointments.view', 'appointments.create', 'appointments.edit',
    'settings.view', 'settings.edit',
    'api_keys.view', 'api_keys.manage',
    'roles.view', 'roles.manage'
  ];
BEGIN
  -- Seed permissions for User roles
  FOR role_rec IN SELECT id, base_role FROM custom_roles WHERE is_system = true LOOP
    IF role_rec.base_role = 'user' THEN
      FOREACH perm_key IN ARRAY user_permissions LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    ELSIF role_rec.base_role = 'admin' THEN
      FOREACH perm_key IN ARRAY admin_permissions LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    ELSIF role_rec.base_role = 'superadmin' THEN
      FOREACH perm_key IN ARRAY all_permissions LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    END IF;
  END LOOP;
END $$;
