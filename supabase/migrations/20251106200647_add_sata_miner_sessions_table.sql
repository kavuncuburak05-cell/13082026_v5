/*
  # Add Sata Miner Sessions Table

  1. New Tables
    - `sata_miner_sessions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `session_id` (text, unique) - Flowise session ID
      - `chat_id` (text) - Flowise chat ID
      - `keyword` (text) - Search keyword
      - `status` (text) - Session status: 'active', 'waiting_input', 'completed', 'failed'
      - `current_state` (jsonb) - Current conversation state
      - `pending_input` (jsonb) - Pending human input request
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `sata_miner_sessions` table
    - Add policies for users to manage their own sessions
*/

CREATE TABLE IF NOT EXISTS sata_miner_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  session_id text UNIQUE NOT NULL,
  chat_id text,
  keyword text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  current_state jsonb DEFAULT '{}'::jsonb,
  pending_input jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE sata_miner_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sessions"
  ON sata_miner_sessions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own sessions"
  ON sata_miner_sessions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own sessions"
  ON sata_miner_sessions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own sessions"
  ON sata_miner_sessions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_sata_miner_sessions_user_id ON sata_miner_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sata_miner_sessions_status ON sata_miner_sessions(status);
CREATE INDEX IF NOT EXISTS idx_sata_miner_sessions_session_id ON sata_miner_sessions(session_id);