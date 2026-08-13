/*
  # Create agent name overrides table

  1. New Tables
    - `agent_name_overrides`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `original_name` (text) - the original agent name from conversation logs
      - `display_name` (text) - the custom display name set by user
      - `created_by` (uuid, foreign key to auth.users)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS
    - Authenticated users can read overrides for their tenant
    - Admin/superadmin can insert, update, delete overrides for their tenant

  3. Notes
    - Unique constraint on (tenant_id, original_name) to prevent duplicates
    - Used by AI CRM Reports to show custom agent names
*/

CREATE TABLE IF NOT EXISTS agent_name_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  original_name text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT unique_tenant_original_name UNIQUE (tenant_id, original_name)
);

ALTER TABLE agent_name_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read overrides for their tenant"
  ON agent_name_overrides
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admin and superadmin can insert overrides"
  ON agent_name_overrides
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admin and superadmin can update overrides"
  ON agent_name_overrides
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admin and superadmin can delete overrides"
  ON agent_name_overrides
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );
