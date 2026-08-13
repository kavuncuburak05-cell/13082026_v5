-- Masking rules table: stores PII detection patterns per tenant
CREATE TABLE IF NOT EXISTS tenant_masking_rules (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'custom',
  pattern_type text NOT NULL DEFAULT 'regex' CHECK (pattern_type IN ('regex', 'ai', 'keyword')),
  pattern text,
  replacement text NOT NULL DEFAULT '[MASKED]',
  is_active boolean NOT NULL DEFAULT true,
  priority integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE tenant_masking_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_masking_rules" ON tenant_masking_rules FOR SELECT
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "insert_own_masking_rules" ON tenant_masking_rules FOR INSERT
  TO authenticated WITH CHECK (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin'))
  );

CREATE POLICY "update_own_masking_rules" ON tenant_masking_rules FOR UPDATE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin'))
  );

CREATE POLICY "delete_own_masking_rules" ON tenant_masking_rules FOR DELETE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin'))
  );

-- Guardrails table: stores content safety and compliance rules per tenant
CREATE TABLE IF NOT EXISTS tenant_guardrails (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  rule_type text NOT NULL DEFAULT 'content_filter' CHECK (rule_type IN ('content_filter', 'topic_restriction', 'compliance', 'toxicity', 'keyword_block', 'alert')),
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  action text NOT NULL DEFAULT 'flag' CHECK (action IN ('flag', 'mask', 'block', 'alert')),
  config jsonb NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE tenant_guardrails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_guardrails" ON tenant_guardrails FOR SELECT
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "insert_own_guardrails" ON tenant_guardrails FOR INSERT
  TO authenticated WITH CHECK (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin'))
  );

CREATE POLICY "update_own_guardrails" ON tenant_guardrails FOR UPDATE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin'))
  );

CREATE POLICY "delete_own_guardrails" ON tenant_guardrails FOR DELETE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin'))
  );

-- Guardrail violation logs for audit trail
CREATE TABLE IF NOT EXISTS guardrail_violations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id uuid REFERENCES roleplay_sessions(id) ON DELETE SET NULL,
  rule_id uuid REFERENCES tenant_guardrails(id) ON DELETE SET NULL,
  masking_rule_id uuid REFERENCES tenant_masking_rules(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  violation_type text NOT NULL,
  original_text text,
  masked_text text,
  severity text NOT NULL DEFAULT 'medium',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE guardrail_violations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_violations" ON guardrail_violations FOR SELECT
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid() AND role IN ('admin', 'superadmin'))
  );

CREATE POLICY "insert_violations" ON guardrail_violations FOR INSERT
  TO authenticated WITH CHECK (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

-- Performance indexes
CREATE INDEX idx_masking_rules_tenant ON tenant_masking_rules(tenant_id, is_active);
CREATE INDEX idx_guardrails_tenant ON tenant_guardrails(tenant_id, is_active);
CREATE INDEX idx_violations_tenant_date ON guardrail_violations(tenant_id, created_at DESC);
CREATE INDEX idx_violations_session ON guardrail_violations(session_id);
