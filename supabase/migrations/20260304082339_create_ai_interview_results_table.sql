/*
  # Create AI Interview Results Table

  1. New Tables
    - `ai_interview_results`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `user_email` (text) - Email of the interviewed person
      - `agent_name` (text) - Name of the AI agent conducting interview
      - `interview_data` (jsonb) - Complete interview data from n8n
      - `status` (text) - Status: 'completed', 'in_progress', 'scheduled', 'failed'
      - `score` (integer) - Interview score (0-100)
      - `duration` (integer) - Duration in seconds
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `ai_interview_results` table
    - Add policies for tenant isolation
    - Admin and superadmin can view all in their tenant
    - Regular users can only view their own results
*/

CREATE TABLE IF NOT EXISTS ai_interview_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  user_email text NOT NULL,
  agent_name text NOT NULL,
  interview_data jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('completed', 'in_progress', 'scheduled', 'failed')),
  score integer CHECK (score >= 0 AND score <= 100),
  duration integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE ai_interview_results ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_ai_interview_results_tenant_id ON ai_interview_results(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_interview_results_user_email ON ai_interview_results(user_email);
CREATE INDEX IF NOT EXISTS idx_ai_interview_results_status ON ai_interview_results(status);
CREATE INDEX IF NOT EXISTS idx_ai_interview_results_created_at ON ai_interview_results(created_at DESC);

CREATE POLICY "Users can view own interview results"
  ON ai_interview_results
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND (
      user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
      OR EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE id = auth.uid() 
        AND role IN ('admin', 'superadmin')
      )
    )
  );

CREATE POLICY "Admins can insert interview results"
  ON ai_interview_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update interview results"
  ON ai_interview_results
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can delete interview results"
  ON ai_interview_results
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Allow service role full access"
  ON ai_interview_results
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION update_ai_interview_results_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_ai_interview_results_updated_at
  BEFORE UPDATE ON ai_interview_results
  FOR EACH ROW
  EXECUTE FUNCTION update_ai_interview_results_updated_at();
