/*
  # Create email send logs table

  1. New Tables
    - `email_send_logs`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `user_id` (uuid, references auth.users)
      - `user_email` (text) - email of the user who sent
      - `user_name` (text) - name of the user who sent
      - `file_name` (text) - original file name
      - `file_size` (bigint) - file size in bytes
      - `file_type` (text) - file extension/mime
      - `status` (text) - pending, sent, failed
      - `webhook_response_status` (integer) - HTTP response code
      - `webhook_url` (text) - the webhook URL used
      - `notes` (text) - optional notes
      - `metadata` (jsonb) - any extra data from webhook response
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `email_send_logs`
    - Authenticated users can read logs from their own tenant
    - Authenticated users can insert logs for their own tenant
    - Admin/superadmin can delete logs from their tenant
*/

CREATE TABLE IF NOT EXISTS email_send_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) NOT NULL,
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  user_email text NOT NULL DEFAULT '',
  user_name text NOT NULL DEFAULT '',
  file_name text NOT NULL DEFAULT '',
  file_size bigint NOT NULL DEFAULT 0,
  file_type text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  webhook_response_status integer,
  webhook_url text NOT NULL DEFAULT '',
  notes text DEFAULT '',
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE email_send_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view email send logs from own tenant"
  ON email_send_logs
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert email send logs for own tenant"
  ON email_send_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND user_id = auth.uid()
  );

CREATE POLICY "Admin and superadmin can delete email send logs"
  ON email_send_logs
  FOR DELETE
  TO authenticated
  USING (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND (
      SELECT role FROM user_profiles WHERE id = auth.uid()
    ) IN ('admin', 'superadmin')
  );

CREATE INDEX IF NOT EXISTS idx_email_send_logs_tenant_id ON email_send_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_email_send_logs_created_at ON email_send_logs(created_at DESC);
