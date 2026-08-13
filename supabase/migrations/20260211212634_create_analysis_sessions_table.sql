/*
  # Create Analysis Sessions Table
  
  This migration creates a new table to track individual analysis sessions.
  Each time a user uploads an Excel file or starts an analysis, a new session is created.

  1. New Tables
    - `analysis_sessions`
      - `id` (uuid, primary key) - Unique session identifier
      - `user_email` (text, not null) - Email of the user who started the analysis
      - `tenant_id` (uuid, not null) - Tenant identifier
      - `session_name` (text) - Optional name for the session
      - `total_candidates` (integer, default 0) - Number of candidates in this session
      - `status` (text, default 'active') - Session status: 'active', 'completed', 'failed'
      - `source_type` (text) - Type of analysis: 'excel', 'pdf', 'whatsapp', etc.
      - `created_at` (timestamptz) - When the session was created
      - `updated_at` (timestamptz) - When the session was last updated
      - `completed_at` (timestamptz, nullable) - When the session was completed

  2. Security
    - Enable RLS on `analysis_sessions` table
    - Add policies for users to read their own sessions
    - Add policies for admins to read tenant sessions
    - Add policy for system to insert new sessions

  3. Indexes
    - Index on user_email for faster lookups
    - Index on tenant_id for faster admin queries
    - Index on created_at for sorting
*/

-- Create analysis_sessions table
CREATE TABLE IF NOT EXISTS analysis_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text NOT NULL,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_name text,
  total_candidates integer DEFAULT 0,
  status text DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed')),
  source_type text CHECK (source_type IN ('excel', 'pdf', 'whatsapp', 'manual')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

-- Enable RLS
ALTER TABLE analysis_sessions ENABLE ROW LEVEL SECURITY;

-- Policy for users to read their own sessions
CREATE POLICY "Users can read own sessions"
  ON analysis_sessions FOR SELECT
  TO authenticated
  USING (auth.jwt()->>'email' = user_email);

-- Policy for admins to read tenant sessions
CREATE POLICY "Admins can read tenant sessions"
  ON analysis_sessions FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

-- Policy for inserting new sessions (allow authenticated users)
CREATE POLICY "Users can create own sessions"
  ON analysis_sessions FOR INSERT
  TO authenticated
  WITH CHECK (auth.jwt()->>'email' = user_email);

-- Policy for updating sessions
CREATE POLICY "Users can update own sessions"
  ON analysis_sessions FOR UPDATE
  TO authenticated
  USING (auth.jwt()->>'email' = user_email)
  WITH CHECK (auth.jwt()->>'email' = user_email);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_analysis_sessions_user_email ON analysis_sessions(user_email);
CREATE INDEX IF NOT EXISTS idx_analysis_sessions_tenant_id ON analysis_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_analysis_sessions_created_at ON analysis_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_sessions_status ON analysis_sessions(status);

-- Add session_id to candidate_analysis_results table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'candidate_analysis_results' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE candidate_analysis_results ADD COLUMN session_id uuid REFERENCES analysis_sessions(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_candidate_analysis_results_session_id ON candidate_analysis_results(session_id);
  END IF;
END $$;