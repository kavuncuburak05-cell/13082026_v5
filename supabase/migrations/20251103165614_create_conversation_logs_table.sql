/*
  # Create conversation_logs table for ElevenLabs call history
  
  1. New Tables
    - `conversation_logs`
      - `id` (uuid, primary key) - Unique identifier
      - `conversation_id` (text, unique) - ElevenLabs conversation ID
      - `agent_id` (uuid, foreign key) - Reference to ai_agents table
      - `elevenlabs_agent_id` (text) - ElevenLabs agent ID
      - `agent_name` (text) - Name of the agent
      - `start_time_unix_secs` (bigint) - Unix timestamp of call start
      - `call_duration_secs` (integer) - Duration in seconds
      - `message_count` (integer) - Number of messages in conversation
      - `status` (text) - Conversation status
      - `call_successful` (text) - success/failure/unknown
      - `transcript_summary` (text) - Summary of the conversation
      - `call_summary_title` (text) - Title/subject of the call
      - `direction` (text) - inbound/outbound
      - `user_id` (text) - User who initiated the call
      - `tenant_id` (uuid, foreign key) - Reference to tenants
      - `created_at` (timestamptz) - When record was created
      - `updated_at` (timestamptz) - When record was last updated
      
  2. Security
    - Enable RLS on `conversation_logs` table
    - Add policies for authenticated users to view their tenant's logs
    - Add policies for admins to view all logs in their tenant
    - Add policies for superadmins to view all logs
    
  3. Indexes
    - Index on conversation_id for quick lookups
    - Index on agent_id for filtering by agent
    - Index on tenant_id for tenant isolation
    - Index on start_time_unix_secs for time-based queries
*/

CREATE TABLE IF NOT EXISTS conversation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id text UNIQUE NOT NULL,
  agent_id uuid REFERENCES ai_agents(id) ON DELETE CASCADE,
  elevenlabs_agent_id text NOT NULL,
  agent_name text NOT NULL,
  start_time_unix_secs bigint NOT NULL,
  call_duration_secs integer DEFAULT 0,
  message_count integer DEFAULT 0,
  status text DEFAULT 'completed',
  call_successful text DEFAULT 'unknown',
  transcript_summary text,
  call_summary_title text,
  direction text DEFAULT 'inbound',
  user_id text,
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_conversation_logs_conversation_id ON conversation_logs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversation_logs_agent_id ON conversation_logs(agent_id);
CREATE INDEX IF NOT EXISTS idx_conversation_logs_tenant_id ON conversation_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_logs_start_time ON conversation_logs(start_time_unix_secs DESC);

-- Enable RLS
ALTER TABLE conversation_logs ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view logs from their tenant
CREATE POLICY "Users can view own tenant conversation logs"
  ON conversation_logs
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Policy: Superadmins can view all logs
CREATE POLICY "Superadmins can view all conversation logs"
  ON conversation_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'superadmin'
    )
  );

-- Policy: System can insert logs (for edge function)
CREATE POLICY "Service role can insert conversation logs"
  ON conversation_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Policy: Admins and superadmins can delete logs
CREATE POLICY "Admins can delete own tenant conversation logs"
  ON conversation_logs
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() 
      AND role IN ('admin', 'superadmin')
      AND (role = 'superadmin' OR tenant_id = conversation_logs.tenant_id)
    )
  );