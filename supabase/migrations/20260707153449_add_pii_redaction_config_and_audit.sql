/*
  # PII/SPI Redaction: Tenant config + audit log

  1. Adds `enable_pii_redaction` (default false) and `pii_redaction_types` text[]
     columns to `tenants` so each tenant can opt-in and choose which PII types
     to redact (email, phone, tckn, iban, credit_card, ip). NULL types means
     "all detectors enabled".

  2. Creates `pii_redaction_audit` table to record every file upload where
     redaction actually removed one or more sensitive tokens. Non-blocking
     insert from the client (a log failure never blocks an upload).

  3. RLS: tenant-scoped inserts for authenticated users; select limited to
     admin / superadmin of the same tenant; no updates; deletes restricted
     to superadmin.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'enable_pii_redaction'
  ) THEN
    ALTER TABLE tenants ADD COLUMN enable_pii_redaction boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'pii_redaction_types'
  ) THEN
    ALTER TABLE tenants ADD COLUMN pii_redaction_types text[] DEFAULT NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS pii_redaction_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  file_type text NOT NULL DEFAULT '',
  file_size_chars integer NOT NULL DEFAULT 0,
  redaction_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_redactions integer NOT NULL DEFAULT 0,
  context text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pii_redaction_audit_tenant_created
  ON pii_redaction_audit (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pii_redaction_audit_user
  ON pii_redaction_audit (user_id);

ALTER TABLE pii_redaction_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pii_audit_insert_own_tenant" ON pii_redaction_audit;
CREATE POLICY "pii_audit_insert_own_tenant"
  ON pii_redaction_audit
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "pii_audit_select_admin_only" ON pii_redaction_audit;
CREATE POLICY "pii_audit_select_admin_only"
  ON pii_redaction_audit
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
        AND (
          role = 'superadmin'
          OR (role = 'admin' AND tenant_id = pii_redaction_audit.tenant_id)
        )
    )
  );

DROP POLICY IF EXISTS "pii_audit_delete_superadmin_only" ON pii_redaction_audit;
CREATE POLICY "pii_audit_delete_superadmin_only"
  ON pii_redaction_audit
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'superadmin'
    )
  );
