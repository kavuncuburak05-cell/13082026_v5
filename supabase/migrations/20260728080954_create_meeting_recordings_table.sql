/*
# Create meeting_recordings table and add recall_api_key to tenants

1. Modified Tables
   - `tenants`
     - `recall_api_key` (text, nullable) — API key for Recall.ai meeting bot service

2. New Tables
   - `meeting_recordings`
     - `id` (uuid, PK)
     - `tenant_id` (uuid, FK → tenants)
     - `user_id` (uuid, FK → user_profiles, default auth.uid())
     - `meeting_url` (text, not null) — Teams/Zoom/Meet meeting link
     - `platform` (text, not null) — 'teams' | 'zoom' | 'google_meet'
     - `title` (text) — user-given title or auto-detected meeting subject
     - `recall_bot_id` (text) — Recall.ai bot ID for tracking
     - `status` (text) — 'pending' | 'joining' | 'recording' | 'processing' | 'completed' | 'failed'
     - `recording_url` (text) — final recording URL once complete
     - `transcript` (text) — meeting transcript if available
     - `duration_seconds` (integer) — meeting duration
     - `participants` (jsonb) — list of detected participants
     - `ai_summary` (text) — AI-generated meeting summary
     - `ai_action_items` (jsonb) — extracted action items
     - `error_message` (text) — error details if status=failed
     - `started_at` (timestamptz) — when the bot joined
     - `ended_at` (timestamptz) — when the meeting ended
     - `created_at` / `updated_at` (timestamptz)

3. Security
   - RLS enabled on meeting_recordings
   - Tenant-scoped CRUD for authenticated users
   - Index on tenant_id, status, created_at

4. Notes
   - This table stores meetings sent to Recall.ai for automated recording
   - The recall_webhook edge function will update rows as the bot progresses
*/

-- Add recall_api_key to tenants
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'recall_api_key'
  ) THEN
    ALTER TABLE tenants ADD COLUMN recall_api_key text;
  END IF;
END $$;

-- Create meeting_recordings table
CREATE TABLE IF NOT EXISTS meeting_recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES user_profiles(id) ON DELETE CASCADE,
  meeting_url text NOT NULL,
  platform text NOT NULL DEFAULT 'teams',
  title text,
  recall_bot_id text,
  status text NOT NULL DEFAULT 'pending',
  recording_url text,
  transcript text,
  duration_seconds integer,
  participants jsonb DEFAULT '[]'::jsonb,
  ai_summary text,
  ai_action_items jsonb DEFAULT '[]'::jsonb,
  error_message text,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT meeting_recordings_status_check CHECK (status IN ('pending', 'joining', 'recording', 'processing', 'completed', 'failed')),
  CONSTRAINT meeting_recordings_platform_check CHECK (platform IN ('teams', 'zoom', 'google_meet'))
);

-- RLS
ALTER TABLE meeting_recordings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_meeting_recordings" ON meeting_recordings;
CREATE POLICY "select_meeting_recordings" ON meeting_recordings FOR SELECT
  TO authenticated
  USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "insert_meeting_recordings" ON meeting_recordings;
CREATE POLICY "insert_meeting_recordings" ON meeting_recordings FOR INSERT
  TO authenticated
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "update_meeting_recordings" ON meeting_recordings;
CREATE POLICY "update_meeting_recordings" ON meeting_recordings FOR UPDATE
  TO authenticated
  USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "delete_meeting_recordings" ON meeting_recordings;
CREATE POLICY "delete_meeting_recordings" ON meeting_recordings FOR DELETE
  TO authenticated
  USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_meeting_recordings_tenant_id ON meeting_recordings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_meeting_recordings_status ON meeting_recordings(status);
CREATE INDEX IF NOT EXISTS idx_meeting_recordings_created_at ON meeting_recordings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_meeting_recordings_recall_bot_id ON meeting_recordings(recall_bot_id);

NOTIFY pgrst, 'reload schema';
