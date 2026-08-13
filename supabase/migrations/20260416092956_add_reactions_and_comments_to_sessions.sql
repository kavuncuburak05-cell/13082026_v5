/*
  # Add reactions (like/dislike) and comments to sessions

  1. Modified Tables
    - `session_likes`
      - Add `reaction_type` column (text, 'like' or 'dislike', default 'like')
      - Drop unique constraint on (session_id, user_id) and recreate it
      - Existing rows default to 'like'

  2. New Tables
    - `session_comments`
      - `id` (uuid, primary key)
      - `session_id` (uuid, references roleplay_sessions)
      - `user_id` (uuid, references auth.users)
      - `tenant_id` (uuid, references tenants)
      - `content` (text, the comment body)
      - `created_at` (timestamptz, default now())

  3. Security
    - Enable RLS on `session_comments`
    - Tenant users can view comments in their tenant
    - Authenticated users can insert their own comments
    - Users can update their own comments
    - Users can delete their own comments

  4. Indexes
    - Index on session_comments(session_id) for fetching comments per session
    - Index on session_comments(tenant_id) for tenant-scoped queries
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'session_likes' AND column_name = 'reaction_type'
  ) THEN
    ALTER TABLE session_likes ADD COLUMN reaction_type text NOT NULL DEFAULT 'like';
  END IF;
END $$;

ALTER TABLE session_likes DROP CONSTRAINT IF EXISTS session_likes_unique_user_session;
ALTER TABLE session_likes ADD CONSTRAINT session_likes_unique_user_session UNIQUE (session_id, user_id);

CREATE TABLE IF NOT EXISTS session_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE session_comments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_session_comments_session_id ON session_comments(session_id);
CREATE INDEX IF NOT EXISTS idx_session_comments_tenant_id ON session_comments(tenant_id);

CREATE POLICY "Tenant users can view session comments"
  ON session_comments
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own comments"
  ON session_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can update own comments"
  ON session_comments
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own comments"
  ON session_comments
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
