/*
  # Create SIP Trunks Configuration Table

  1. New Tables
    - `sip_trunks`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `name` (text) - Friendly name for the SIP trunk
      - `sip_username` (text) - SIP username
      - `sip_password` (text) - SIP password (encrypted)
      - `sip_server` (text) - SIP server address
      - `sip_port` (integer) - SIP server port
      - `elevenlabs_telephony_id` (text) - ElevenLabs telephony provider ID
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
      - `created_by` (uuid, foreign key to user_profiles)

  2. Security
    - Enable RLS on `sip_trunks` table
    - Add policies for tenant isolation
    - Only admins and superadmins can manage SIP trunks

  3. Indexes
    - Index on tenant_id for fast tenant-based queries
    - Index on elevenlabs_telephony_id for lookups
*/

-- Create SIP trunks table
CREATE TABLE IF NOT EXISTS sip_trunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  sip_username text NOT NULL,
  sip_password text NOT NULL,
  sip_server text NOT NULL,
  sip_port integer NOT NULL DEFAULT 5060,
  elevenlabs_telephony_id text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES user_profiles(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE sip_trunks ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_sip_trunks_tenant_id ON sip_trunks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sip_trunks_elevenlabs_id ON sip_trunks(elevenlabs_telephony_id);

-- Superadmins can view all SIP trunks
CREATE POLICY "Superadmins can view all SIP trunks"
  ON sip_trunks
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'superadmin'
    )
  );

-- Admins and users can view own tenant SIP trunks
CREATE POLICY "Users can view own tenant SIP trunks"
  ON sip_trunks
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
    )
  );

-- Admins can insert SIP trunks for own tenant
CREATE POLICY "Admins can insert own tenant SIP trunks"
  ON sip_trunks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

-- Admins can update own tenant SIP trunks
CREATE POLICY "Admins can update own tenant SIP trunks"
  ON sip_trunks
  FOR UPDATE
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

-- Admins can delete own tenant SIP trunks
CREATE POLICY "Admins can delete own tenant SIP trunks"
  ON sip_trunks
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_sip_trunks_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_sip_trunks_updated_at_trigger
  BEFORE UPDATE ON sip_trunks
  FOR EACH ROW
  EXECUTE FUNCTION update_sip_trunks_updated_at();
