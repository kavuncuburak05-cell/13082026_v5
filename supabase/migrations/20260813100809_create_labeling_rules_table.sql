/*
# Create labeling_rules table for keyword-based data labeling

1. New Tables
   - `labeling_rules`
     - `id` (uuid, primary key)
     - `tenant_id` (uuid, FK to tenants, not null)
     - `topic` (text, not null) — the label/category name (e.g. "Kargo Sorunu")
     - `keywords` (text[], not null) — list of keywords that trigger this topic
     - `color` (text) — optional hex color for visual distinction
     - `created_by` (uuid, FK to auth.users)
     - `created_at` (timestamptz)
     - `updated_at` (timestamptz)

2. Security
   - RLS enabled, tenant-scoped CRUD for authenticated users.
   - Admin/superadmin can manage; all tenant users can read.
*/

CREATE TABLE IF NOT EXISTS labeling_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  topic text NOT NULL,
  keywords text[] NOT NULL DEFAULT '{}',
  color text DEFAULT '#3B82F6',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_labeling_rules_tenant ON labeling_rules(tenant_id);

ALTER TABLE labeling_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_labeling_rules" ON labeling_rules;
CREATE POLICY "select_labeling_rules" ON labeling_rules FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "insert_labeling_rules" ON labeling_rules;
CREATE POLICY "insert_labeling_rules" ON labeling_rules FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "update_labeling_rules" ON labeling_rules;
CREATE POLICY "update_labeling_rules" ON labeling_rules FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "delete_labeling_rules" ON labeling_rules;
CREATE POLICY "delete_labeling_rules" ON labeling_rules FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );
