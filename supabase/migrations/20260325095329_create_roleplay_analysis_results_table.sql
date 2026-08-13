/*
  # Create roleplay_analysis_results table

  1. New Tables
    - `roleplay_analysis_results`
      - `id` (uuid, primary key) - Unique identifier
      - `tenant_id` (uuid, FK to tenants) - Tenant isolation
      - `agent_id` (uuid, FK to ai_agents) - Which agent/scenario was analyzed
      - `analyzed_by` (uuid, FK to auth.users) - User who ran the analysis
      - `analyzed_user_id` (uuid, nullable) - If analysis was filtered by a specific user
      - `quality_score` (integer) - Overall quality score 0-100
      - `response_quality` (jsonb) - Clarity, professionalism, helpfulness, efficiency scores
      - `performance_metrics` (jsonb) - Avg response time, resolution rate, user satisfaction
      - `criteria_evaluation` (jsonb) - Structured scoring criteria results (overallCompliance, criteria array, strengths, gaps)
      - `user_sentiment` (jsonb) - Positive, neutral, negative counts
      - `summary` (text) - AI-generated summary text
      - `insights` (jsonb) - Array of insight strings
      - `recommendations` (jsonb) - Array of recommendation strings
      - `topics` (jsonb) - Array of topic objects with name, count, sentiment
      - `trending_issues` (jsonb) - Array of trending issue objects
      - `total_sessions` (integer) - How many sessions were analyzed
      - `avg_duration` (numeric) - Average session duration in seconds
      - `full_result` (jsonb) - Complete raw analysis result for future reference
      - `date_range_start` (timestamptz, nullable) - Optional date filter start
      - `date_range_end` (timestamptz, nullable) - Optional date filter end
      - `created_at` (timestamptz) - When analysis was created

  2. Security
    - Enable RLS on `roleplay_analysis_results`
    - Admins/superadmins can read all results within their tenant
    - Regular users can read results where they are the analyzed user
    - Authenticated users can insert results for their tenant
*/

CREATE TABLE IF NOT EXISTS roleplay_analysis_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  agent_id uuid NOT NULL REFERENCES ai_agents(id),
  analyzed_by uuid NOT NULL REFERENCES auth.users(id),
  analyzed_user_id uuid REFERENCES auth.users(id),
  quality_score integer DEFAULT 0,
  response_quality jsonb DEFAULT '{}'::jsonb,
  performance_metrics jsonb DEFAULT '{}'::jsonb,
  criteria_evaluation jsonb DEFAULT '{}'::jsonb,
  user_sentiment jsonb DEFAULT '{}'::jsonb,
  summary text DEFAULT '',
  insights jsonb DEFAULT '[]'::jsonb,
  recommendations jsonb DEFAULT '[]'::jsonb,
  topics jsonb DEFAULT '[]'::jsonb,
  trending_issues jsonb DEFAULT '[]'::jsonb,
  total_sessions integer DEFAULT 0,
  avg_duration numeric DEFAULT 0,
  full_result jsonb DEFAULT '{}'::jsonb,
  date_range_start timestamptz,
  date_range_end timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE roleplay_analysis_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read all tenant analysis results"
  ON roleplay_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (
      (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can read own analysis results"
  ON roleplay_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (analyzed_user_id = auth.uid() OR analyzed_by = auth.uid())
  );

CREATE POLICY "Authenticated users can insert analysis results"
  ON roleplay_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Admins can delete tenant analysis results"
  ON roleplay_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (
      (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

CREATE INDEX IF NOT EXISTS idx_roleplay_analysis_results_tenant_id ON roleplay_analysis_results(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_analysis_results_agent_id ON roleplay_analysis_results(agent_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_analysis_results_analyzed_user ON roleplay_analysis_results(analyzed_user_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_analysis_results_created_at ON roleplay_analysis_results(created_at DESC);