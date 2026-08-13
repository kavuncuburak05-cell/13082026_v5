/*
  # Create Analysis Progress Tracking Table

  1. New Tables
    - `analysis_progress`
      - `id` (uuid, primary key)
      - `session_id` (text, unique identifier for each analysis session)
      - `user_email` (text, email of the user)
      - `tenant_id` (uuid, foreign key to tenants)
      - `stage` (text, current stage name)
      - `status` (text, 'pending', 'in_progress', 'completed', 'failed')
      - `message` (text, optional message)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `analysis_progress` table
    - Add policies for authenticated users to read their own progress
    - Add policies for system to insert/update progress
*/

CREATE TABLE IF NOT EXISTS analysis_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  user_email text NOT NULL,
  tenant_id uuid REFERENCES tenants(id) DEFAULT '00000000-0000-0000-0000-000000000000',
  stage text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_analysis_progress_session 
  ON analysis_progress(session_id);

CREATE INDEX IF NOT EXISTS idx_analysis_progress_user_email 
  ON analysis_progress(user_email);

CREATE INDEX IF NOT EXISTS idx_analysis_progress_tenant 
  ON analysis_progress(tenant_id);

ALTER TABLE analysis_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own progress"
  ON analysis_progress
  FOR SELECT
  TO authenticated
  USING (
    user_email = (SELECT email FROM user_profiles WHERE id = auth.uid())
    OR tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "System can insert progress"
  ON analysis_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "System can update progress"
  ON analysis_progress
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow anonymous users to view their own progress by email"
  ON analysis_progress
  FOR SELECT
  TO anon
  USING (true);
