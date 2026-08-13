/*
# Create KVKK Consent Logs Table

1. New Tables
   - `kvkk_consent_logs`
     - `id` (uuid, primary key)
     - `user_id` (uuid, references auth.users)
     - `tenant_id` (uuid, references tenants)
     - `consent_type` (text) - e.g. 'screen_recording', 'video_call'
     - `consent_text` (text) - the full KVKK text shown to user
     - `accepted` (boolean) - whether user accepted
     - `user_agent` (text) - browser user agent
     - `ip_address` (text) - optional IP info
     - `recording_id` (text) - linked recording if applicable
     - `created_at` (timestamptz)

2. Security
   - RLS enabled
   - Authenticated users can insert their own consent logs
   - Authenticated users can read their own consent logs
   - Admins/superadmins can read tenant consent logs

3. Notes
   - This table logs KVKK (Turkish data protection) consent
     given before screen recordings for compliance purposes.
*/

CREATE TABLE IF NOT EXISTS kvkk_consent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL,
  consent_type text NOT NULL DEFAULT 'screen_recording',
  consent_text text NOT NULL,
  accepted boolean NOT NULL DEFAULT true,
  user_agent text,
  ip_address text,
  recording_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kvkk_consent_logs_user_id ON kvkk_consent_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_kvkk_consent_logs_tenant_id ON kvkk_consent_logs(tenant_id);

ALTER TABLE kvkk_consent_logs ENABLE ROW LEVEL SECURITY;

-- Users can insert their own consent logs
DROP POLICY IF EXISTS "insert_own_kvkk_consent" ON kvkk_consent_logs;
CREATE POLICY "insert_own_kvkk_consent" ON kvkk_consent_logs FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

-- Users can read their own consent logs
DROP POLICY IF EXISTS "select_own_kvkk_consent" ON kvkk_consent_logs;
CREATE POLICY "select_own_kvkk_consent" ON kvkk_consent_logs FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

-- Admins can read all consent logs in their tenant
DROP POLICY IF EXISTS "admin_select_kvkk_consent" ON kvkk_consent_logs;
CREATE POLICY "admin_select_kvkk_consent" ON kvkk_consent_logs FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
        AND user_profiles.tenant_id = kvkk_consent_logs.tenant_id
        AND user_profiles.role IN ('admin', 'superadmin')
    )
  );

-- No update or delete allowed - consent logs are immutable
