
-- Interview Outcomes table (tracks if employee stayed or left)
CREATE TABLE IF NOT EXISTS interview_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  recording_id UUID REFERENCES screen_recordings(id) ON DELETE SET NULL,
  assignment_id UUID REFERENCES recording_assignments(id) ON DELETE SET NULL,
  employee_name TEXT NOT NULL,
  employee_department TEXT,
  employee_email TEXT,
  interview_date DATE NOT NULL DEFAULT CURRENT_DATE,
  interviewer_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  outcome TEXT NOT NULL DEFAULT 'pending' CHECK (outcome IN ('stayed', 'left', 'pending', 'probation')),
  outcome_date DATE,
  retention_days INTEGER,
  satisfaction_score INTEGER CHECK (satisfaction_score >= 1 AND satisfaction_score <= 10),
  notes TEXT,
  risk_level TEXT CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Action Items table
CREATE TABLE IF NOT EXISTS interview_action_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  recording_id UUID REFERENCES screen_recordings(id) ON DELETE SET NULL,
  assignment_id UUID REFERENCES recording_assignments(id) ON DELETE SET NULL,
  employee_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  assigned_to UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  category TEXT CHECK (category IN ('salary', 'role_change', 'training', 'environment', 'management', 'benefits', 'other')),
  created_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Interview Playbooks/Templates table
CREATE TABLE IF NOT EXISTS interview_playbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'salary', 'career', 'environment', 'management', 'burnout', 'relocation')),
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  tips TEXT,
  is_active BOOLEAN DEFAULT true,
  usage_count INTEGER DEFAULT 0,
  created_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Employee Risk Profiles table
CREATE TABLE IF NOT EXISTS employee_risk_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  employee_email TEXT,
  employee_department TEXT,
  employee_position TEXT,
  employee_start_date DATE,
  risk_level TEXT NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  risk_factors JSONB DEFAULT '[]'::jsonb,
  satisfaction_history JSONB DEFAULT '[]'::jsonb,
  interview_count INTEGER DEFAULT 0,
  last_interview_date DATE,
  last_outcome TEXT CHECK (last_outcome IN ('stayed', 'left', 'pending', 'probation')),
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI Analysis Results table
CREATE TABLE IF NOT EXISTS recording_ai_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  recording_id UUID NOT NULL REFERENCES screen_recordings(id) ON DELETE CASCADE,
  analysis_type TEXT NOT NULL DEFAULT 'full' CHECK (analysis_type IN ('full', 'transcript', 'emotion', 'summary', 'risk')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  transcript TEXT,
  summary TEXT,
  emotion_analysis JSONB,
  keywords JSONB DEFAULT '[]'::jsonb,
  risk_score INTEGER CHECK (risk_score >= 0 AND risk_score <= 100),
  risk_indicators JSONB DEFAULT '[]'::jsonb,
  recommendations JSONB DEFAULT '[]'::jsonb,
  sentiment_overall TEXT CHECK (sentiment_overall IN ('positive', 'neutral', 'negative', 'mixed')),
  confidence_score NUMERIC(3,2),
  processing_time_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE interview_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_action_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_playbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_risk_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE recording_ai_analyses ENABLE ROW LEVEL SECURITY;

-- RLS for interview_outcomes
CREATE POLICY "select_own_tenant_outcomes" ON interview_outcomes FOR SELECT
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "insert_own_tenant_outcomes" ON interview_outcomes FOR INSERT
  TO authenticated WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "update_own_tenant_outcomes" ON interview_outcomes FOR UPDATE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "delete_own_tenant_outcomes" ON interview_outcomes FOR DELETE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

-- RLS for interview_action_items
CREATE POLICY "select_own_tenant_actions" ON interview_action_items FOR SELECT
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "insert_own_tenant_actions" ON interview_action_items FOR INSERT
  TO authenticated WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "update_own_tenant_actions" ON interview_action_items FOR UPDATE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "delete_own_tenant_actions" ON interview_action_items FOR DELETE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

-- RLS for interview_playbooks
CREATE POLICY "select_own_tenant_playbooks" ON interview_playbooks FOR SELECT
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "insert_own_tenant_playbooks" ON interview_playbooks FOR INSERT
  TO authenticated WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "update_own_tenant_playbooks" ON interview_playbooks FOR UPDATE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "delete_own_tenant_playbooks" ON interview_playbooks FOR DELETE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

-- RLS for employee_risk_profiles
CREATE POLICY "select_own_tenant_risk_profiles" ON employee_risk_profiles FOR SELECT
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "insert_own_tenant_risk_profiles" ON employee_risk_profiles FOR INSERT
  TO authenticated WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "update_own_tenant_risk_profiles" ON employee_risk_profiles FOR UPDATE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "delete_own_tenant_risk_profiles" ON employee_risk_profiles FOR DELETE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

-- RLS for recording_ai_analyses
CREATE POLICY "select_own_tenant_ai_analyses" ON recording_ai_analyses FOR SELECT
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "insert_own_tenant_ai_analyses" ON recording_ai_analyses FOR INSERT
  TO authenticated WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "update_own_tenant_ai_analyses" ON recording_ai_analyses FOR UPDATE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));
CREATE POLICY "delete_own_tenant_ai_analyses" ON recording_ai_analyses FOR DELETE
  TO authenticated USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

-- Indexes
CREATE INDEX idx_interview_outcomes_tenant ON interview_outcomes(tenant_id);
CREATE INDEX idx_interview_outcomes_employee ON interview_outcomes(employee_name);
CREATE INDEX idx_interview_action_items_tenant ON interview_action_items(tenant_id);
CREATE INDEX idx_interview_action_items_status ON interview_action_items(status);
CREATE INDEX idx_interview_playbooks_tenant ON interview_playbooks(tenant_id);
CREATE INDEX idx_employee_risk_profiles_tenant ON employee_risk_profiles(tenant_id);
CREATE INDEX idx_employee_risk_profiles_risk ON employee_risk_profiles(risk_level);
CREATE INDEX idx_recording_ai_analyses_tenant ON recording_ai_analyses(tenant_id);
CREATE INDEX idx_recording_ai_analyses_recording ON recording_ai_analyses(recording_id);

-- updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_interview_outcomes_updated_at BEFORE UPDATE ON interview_outcomes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_interview_action_items_updated_at BEFORE UPDATE ON interview_action_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_interview_playbooks_updated_at BEFORE UPDATE ON interview_playbooks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_employee_risk_profiles_updated_at BEFORE UPDATE ON employee_risk_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_recording_ai_analyses_updated_at BEFORE UPDATE ON recording_ai_analyses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
