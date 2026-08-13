/*
  # Create session likes table

  1. New Tables
    - `session_likes`
      - `id` (uuid, primary key)
      - `session_id` (uuid, references roleplay_sessions)
      - `user_id` (uuid, references auth.users)
      - `tenant_id` (uuid, references tenants)
      - `created_at` (timestamptz, default now())
    - Unique constraint on (session_id, user_id) to prevent duplicate likes

  2. Security
    - Enable RLS on `session_likes` table
    - Authenticated users in the same tenant can view likes
    - Authenticated users can insert their own likes
    - Authenticated users can delete their own likes

  3. Indexes
    - Index on session_id for counting likes per session
    - Index on tenant_id for tenant-scoped queries
    - Index on agent_id for aggregating likes per scenario/agent
*/

CREATE TABLE IF NOT EXISTS session_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE session_likes ADD CONSTRAINT session_likes_unique_user_session UNIQUE (session_id, user_id);

ALTER TABLE session_likes ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_session_likes_session_id ON session_likes(session_id);
CREATE INDEX IF NOT EXISTS idx_session_likes_tenant_id ON session_likes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_session_likes_agent_id ON session_likes(agent_id);

CREATE POLICY "Tenant users can view session likes"
  ON session_likes
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own likes"
  ON session_likes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own likes"
  ON session_likes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
