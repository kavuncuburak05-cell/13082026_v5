/*
  # Create appointment tracking table and add tracking webhook URL to tenants

  1. New Tables
    - `appointment_tracking`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `data` (jsonb) - The full webhook payload data
      - `source` (text) - Source identifier for the webhook
      - `status` (text) - Status of the appointment (e.g., scheduled, completed, cancelled)
      - `candidate_name` (text) - Name of the candidate/person
      - `candidate_phone` (text) - Phone number
      - `candidate_email` (text) - Email address
      - `appointment_date` (timestamptz) - Scheduled appointment date
      - `notes` (text) - Any additional notes
      - `created_at` (timestamptz) - When the record was created

  2. Modified Tables
    - `tenants`
      - `tracking_webhook_url` (text, nullable) - URL for the appointment tracking webhook that receives results

  3. Security
    - RLS enabled on `appointment_tracking`
    - Tenant-based access control for SELECT
    - Service role insert for webhook data
    - Admin/superadmin delete access

  4. Indexes
    - tenant_id for fast tenant filtering
    - created_at for time-based queries
    - status for filtering by appointment status
*/

CREATE TABLE IF NOT EXISTS appointment_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text DEFAULT 'webhook',
  status text DEFAULT 'pending',
  candidate_name text,
  candidate_phone text,
  candidate_email text,
  appointment_date timestamptz,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE appointment_tracking ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_appointment_tracking_tenant_id ON appointment_tracking(tenant_id);
CREATE INDEX IF NOT EXISTS idx_appointment_tracking_created_at ON appointment_tracking(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointment_tracking_status ON appointment_tracking(status);

CREATE POLICY "Tenant users can view their appointment tracking data"
  ON appointment_tracking FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can insert appointment tracking data"
  ON appointment_tracking FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can update appointment tracking data"
  ON appointment_tracking FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete appointment tracking data"
  ON appointment_tracking FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'tracking_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN tracking_webhook_url text;
  END IF;
END $$;
