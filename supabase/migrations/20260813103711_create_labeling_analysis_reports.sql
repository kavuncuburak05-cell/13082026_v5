/*
# Create labeling_analysis_reports table

Stores each AI analysis run from the Data Labeling page so results can
be tracked cumulatively over time on a dashboard.

1. New Tables
   - `labeling_analysis_reports`
     - `id` (uuid, primary key)
     - `tenant_id` (uuid, FK to tenants, not null)
     - `created_by` (uuid, FK to auth.users, defaults to current user)
     - `title` (text) — user-supplied or auto-generated title
     - `source_type` (text) — 'excel' or 'text'
     - `source_name` (text) — file name or null
     - `total_records` (integer) — how many records were analyzed
     - `labeled_count` (integer) — how many got at least one keyword label
     - `unlabeled_count` (integer)
     - `label_distribution` (jsonb) — { "topic": count, ... }
     - `sentiment_label` (text)
     - `sentiment_score` (integer)
     - `sentiment_distribution` (jsonb) — { "pozitif": %, ... }
     - `categories` (jsonb) — array of { name, count, percentage }
     - `top_issues` (jsonb) — array of { issue, frequency, severity }
     - `recommendations` (jsonb) — array of strings
     - `customer_insights` (jsonb) — array of strings
     - `summary` (text) — AI-generated summary
     - `created_at` (timestamptz)

2. Security
   - RLS enabled, tenant-scoped read/write for authenticated users.
   - Delete restricted to admin/superadmin.
*/

CREATE TABLE IF NOT EXISTS labeling_analysis_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT '',
  source_type text NOT NULL DEFAULT 'text',
  source_name text,
  total_records integer NOT NULL DEFAULT 0,
  labeled_count integer NOT NULL DEFAULT 0,
  unlabeled_count integer NOT NULL DEFAULT 0,
  label_distribution jsonb NOT NULL DEFAULT '{}',
  sentiment_label text,
  sentiment_score integer,
  sentiment_distribution jsonb,
  categories jsonb DEFAULT '[]',
  top_issues jsonb DEFAULT '[]',
  recommendations jsonb DEFAULT '[]',
  customer_insights jsonb DEFAULT '[]',
  summary text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_labeling_reports_tenant ON labeling_analysis_reports(tenant_id);
CREATE INDEX IF NOT EXISTS idx_labeling_reports_created ON labeling_analysis_reports(created_at DESC);

ALTER TABLE labeling_analysis_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_labeling_reports" ON labeling_analysis_reports;
CREATE POLICY "select_labeling_reports" ON labeling_analysis_reports FOR SELECT
  TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "insert_labeling_reports" ON labeling_analysis_reports;
CREATE POLICY "insert_labeling_reports" ON labeling_analysis_reports FOR INSERT
  TO authenticated
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "update_labeling_reports" ON labeling_analysis_reports;
CREATE POLICY "update_labeling_reports" ON labeling_analysis_reports FOR UPDATE
  TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "delete_labeling_reports" ON labeling_analysis_reports;
CREATE POLICY "delete_labeling_reports" ON labeling_analysis_reports FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );
