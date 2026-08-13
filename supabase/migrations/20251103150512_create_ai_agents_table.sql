/*
  # Create AI Agents Table

  1. New Tables
    - `ai_agents`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `tenant_id` (uuid, foreign key to tenants)
      - `name` (text) - Agent name
      - `description` (text) - Agent description
      - `provider` (text) - AI provider (openai, google, deepseek, etc.)
      - `model` (text) - Model name
      - `voice` (text) - Voice selection
      - `language` (text) - Language code
      - `temperature` (numeric) - Model temperature
      - `max_tokens` (integer) - Max tokens
      - `system_prompt` (text) - System prompt
      - `first_message` (text) - First message
      - `interruptible` (boolean) - Can be interrupted
      - `end_call_message` (text) - End call message
      - `tools` (jsonb) - Agent tools configuration
      - `knowledge_base` (jsonb) - Knowledge base files
      - `elevenlabs_agent_id` (text, nullable) - ElevenLabs agent ID
      - `vapi_assistant_id` (text, nullable) - Vapi assistant ID
      - `status` (text) - Agent status (draft, active, error)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `ai_agents` table
    - Superadmins can create, read, update, delete all agents
    - Regular users can only read agents in their tenant
*/

CREATE TABLE IF NOT EXISTS ai_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  description text DEFAULT '',
  provider text NOT NULL DEFAULT 'openai',
  model text NOT NULL DEFAULT 'gpt-4',
  voice text NOT NULL DEFAULT 'alloy',
  language text NOT NULL DEFAULT 'tr-TR',
  temperature numeric NOT NULL DEFAULT 0.7,
  max_tokens integer NOT NULL DEFAULT 1000,
  system_prompt text DEFAULT '',
  first_message text NOT NULL,
  interruptible boolean NOT NULL DEFAULT true,
  end_call_message text NOT NULL,
  tools jsonb DEFAULT '[]'::jsonb,
  knowledge_base jsonb DEFAULT '[]'::jsonb,
  elevenlabs_agent_id text,
  vapi_assistant_id text,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE ai_agents ENABLE ROW LEVEL SECURITY;

-- Superadmins can do everything
CREATE POLICY "Superadmins can view all agents"
  ON ai_agents FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

CREATE POLICY "Superadmins can create agents"
  ON ai_agents FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

CREATE POLICY "Superadmins can update agents"
  ON ai_agents FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

CREATE POLICY "Superadmins can delete agents"
  ON ai_agents FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

-- Regular users can view agents in their tenant
CREATE POLICY "Users can view agents in their tenant"
  ON ai_agents FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
    )
  );

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_ai_agents_user_id ON ai_agents(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_agents_tenant_id ON ai_agents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_agents_status ON ai_agents(status);

-- Add trigger to update updated_at
CREATE OR REPLACE FUNCTION update_ai_agents_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ai_agents_updated_at
  BEFORE UPDATE ON ai_agents
  FOR EACH ROW
  EXECUTE FUNCTION update_ai_agents_updated_at();
