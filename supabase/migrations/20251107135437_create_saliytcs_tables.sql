/*
  # Create Saliytcs (Speech Analytics) Tables

  1. New Tables
    - `saliytcs_sessions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `tenant_id` (uuid, foreign key to tenants)
      - `session_name` (text) - Name/identifier for the analytics session
      - `source_type` (text) - Type of data source (elevenlabs, twilio, custom, etc.)
      - `total_calls` (integer) - Total number of calls/transcripts uploaded
      - `processed_calls` (integer) - Number of calls processed
      - `status` (text) - processing, completed, failed
      - `uploaded_data` (jsonb) - Raw uploaded data
      - `analysis_result` (jsonb) - AI analysis results
      - `insights` (jsonb) - Key insights extracted
      - `sentiment_summary` (jsonb) - Overall sentiment analysis
      - `topics` (text[]) - Identified topics/themes
      - `keywords` (text[]) - Important keywords
      - `metadata` (jsonb) - Additional metadata
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `saliytcs_calls`
      - `id` (uuid, primary key)
      - `session_id` (uuid, foreign key to saliytcs_sessions)
      - `call_id` (text) - External call identifier
      - `transcript` (text) - Call transcript
      - `duration` (integer) - Call duration in seconds
      - `sentiment` (text) - positive, negative, neutral
      - `sentiment_score` (numeric) - Sentiment score
      - `topics` (text[]) - Topics discussed
      - `keywords` (text[]) - Important keywords
      - `speaker_analysis` (jsonb) - Speaker-specific analysis
      - `timestamp` (timestamptz) - Call timestamp
      - `metadata` (jsonb) - Additional call metadata
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
    - Add policies for tenant isolation
    - Add policies for admin access
*/

-- Create saliytcs_sessions table
CREATE TABLE IF NOT EXISTS saliytcs_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  session_name text NOT NULL,
  source_type text NOT NULL DEFAULT 'custom',
  total_calls integer DEFAULT 0,
  processed_calls integer DEFAULT 0,
  status text NOT NULL DEFAULT 'processing',
  uploaded_data jsonb DEFAULT '{}',
  analysis_result jsonb DEFAULT '{}',
  insights jsonb DEFAULT '[]',
  sentiment_summary jsonb DEFAULT '{}',
  topics text[] DEFAULT '{}',
  keywords text[] DEFAULT '{}',
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create saliytcs_calls table
CREATE TABLE IF NOT EXISTS saliytcs_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES saliytcs_sessions(id) ON DELETE CASCADE NOT NULL,
  call_id text,
  transcript text NOT NULL,
  duration integer,
  sentiment text,
  sentiment_score numeric(5,2),
  topics text[] DEFAULT '{}',
  keywords text[] DEFAULT '{}',
  speaker_analysis jsonb DEFAULT '{}',
  timestamp timestamptz,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE saliytcs_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE saliytcs_calls ENABLE ROW LEVEL SECURITY;

-- RLS Policies for saliytcs_sessions

-- Users can view sessions in their tenant
CREATE POLICY "Users can view sessions in their tenant"
  ON saliytcs_sessions
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Users can insert sessions in their tenant
CREATE POLICY "Users can insert sessions in their tenant"
  ON saliytcs_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Users can update their own sessions
CREATE POLICY "Users can update their own sessions"
  ON saliytcs_sessions
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Users can delete their own sessions
CREATE POLICY "Users can delete their own sessions"
  ON saliytcs_sessions
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for saliytcs_calls

-- Users can view calls in their tenant's sessions
CREATE POLICY "Users can view calls in their tenant sessions"
  ON saliytcs_calls
  FOR SELECT
  TO authenticated
  USING (
    session_id IN (
      SELECT id FROM saliytcs_sessions
      WHERE tenant_id IN (
        SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

-- Users can insert calls to their sessions
CREATE POLICY "Users can insert calls to their sessions"
  ON saliytcs_calls
  FOR INSERT
  TO authenticated
  WITH CHECK (
    session_id IN (
      SELECT id FROM saliytcs_sessions WHERE user_id = auth.uid()
    )
  );

-- Users can update calls in their sessions
CREATE POLICY "Users can update calls in their sessions"
  ON saliytcs_calls
  FOR UPDATE
  TO authenticated
  USING (
    session_id IN (
      SELECT id FROM saliytcs_sessions WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    session_id IN (
      SELECT id FROM saliytcs_sessions WHERE user_id = auth.uid()
    )
  );

-- Users can delete calls in their sessions
CREATE POLICY "Users can delete calls in their sessions"
  ON saliytcs_calls
  FOR DELETE
  TO authenticated
  USING (
    session_id IN (
      SELECT id FROM saliytcs_sessions WHERE user_id = auth.uid()
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_saliytcs_sessions_user_id ON saliytcs_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_sessions_tenant_id ON saliytcs_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_sessions_status ON saliytcs_sessions(status);
CREATE INDEX IF NOT EXISTS idx_saliytcs_calls_session_id ON saliytcs_calls(session_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_calls_sentiment ON saliytcs_calls(sentiment);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_saliytcs_sessions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_saliytcs_sessions_updated_at
  BEFORE UPDATE ON saliytcs_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_saliytcs_sessions_updated_at();