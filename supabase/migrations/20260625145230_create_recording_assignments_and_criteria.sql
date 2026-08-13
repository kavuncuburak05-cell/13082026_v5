-- Recording Assignments: Managers assign "keep interview" recording tasks to employees
CREATE TABLE IF NOT EXISTS recording_assignments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES auth.users(id),
  assigned_to uuid NOT NULL REFERENCES auth.users(id),
  title text NOT NULL,
  description text,
  employee_name text,
  employee_department text,
  risk_level text CHECK (risk_level IN ('low', 'medium', 'high', 'critical')) DEFAULT 'medium',
  due_date timestamptz,
  status text CHECK (status IN ('pending', 'in_progress', 'completed', 'overdue', 'cancelled')) DEFAULT 'pending',
  recording_id uuid REFERENCES screen_recordings(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_recording_assignments_tenant ON recording_assignments(tenant_id);
CREATE INDEX idx_recording_assignments_assigned_to ON recording_assignments(assigned_to);
CREATE INDEX idx_recording_assignments_status ON recording_assignments(status);
CREATE INDEX idx_recording_assignments_due_date ON recording_assignments(due_date);

ALTER TABLE recording_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_recording_assignments" ON recording_assignments FOR SELECT
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "insert_recording_assignments" ON recording_assignments FOR INSERT
  TO authenticated WITH CHECK (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND assigned_by = auth.uid()
  );

CREATE POLICY "update_recording_assignments" ON recording_assignments FOR UPDATE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (assigned_by = auth.uid() OR assigned_to = auth.uid())
  );

CREATE POLICY "delete_recording_assignments" ON recording_assignments FOR DELETE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND assigned_by = auth.uid()
  );

-- Quality Criteria: Define what makes a good keep conversation
CREATE TABLE IF NOT EXISTS recording_quality_criteria (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  category text CHECK (category IN ('communication', 'empathy', 'solution', 'listening', 'professionalism', 'other')) DEFAULT 'other',
  max_score integer DEFAULT 10 CHECK (max_score > 0 AND max_score <= 100),
  weight numeric(3,2) DEFAULT 1.00 CHECK (weight > 0 AND weight <= 5),
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_recording_quality_criteria_tenant ON recording_quality_criteria(tenant_id);

ALTER TABLE recording_quality_criteria ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_recording_quality_criteria" ON recording_quality_criteria FOR SELECT
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "insert_recording_quality_criteria" ON recording_quality_criteria FOR INSERT
  TO authenticated WITH CHECK (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "update_recording_quality_criteria" ON recording_quality_criteria FOR UPDATE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "delete_recording_quality_criteria" ON recording_quality_criteria FOR DELETE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

-- Recording Evaluations: Score recordings against quality criteria
CREATE TABLE IF NOT EXISTS recording_evaluations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  recording_id uuid NOT NULL REFERENCES screen_recordings(id) ON DELETE CASCADE,
  criteria_id uuid NOT NULL REFERENCES recording_quality_criteria(id) ON DELETE CASCADE,
  evaluator_id uuid NOT NULL REFERENCES auth.users(id),
  score integer NOT NULL CHECK (score >= 0),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(recording_id, criteria_id, evaluator_id)
);

CREATE INDEX idx_recording_evaluations_recording ON recording_evaluations(recording_id);
CREATE INDEX idx_recording_evaluations_tenant ON recording_evaluations(tenant_id);

ALTER TABLE recording_evaluations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_recording_evaluations" ON recording_evaluations FOR SELECT
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "insert_recording_evaluations" ON recording_evaluations FOR INSERT
  TO authenticated WITH CHECK (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND evaluator_id = auth.uid()
  );

CREATE POLICY "update_recording_evaluations" ON recording_evaluations FOR UPDATE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND evaluator_id = auth.uid()
  );

CREATE POLICY "delete_recording_evaluations" ON recording_evaluations FOR DELETE
  TO authenticated USING (
    tenant_id IN (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND evaluator_id = auth.uid()
  );

-- Trigger for updated_at
CREATE TRIGGER set_recording_assignments_updated_at
  BEFORE UPDATE ON recording_assignments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_recording_quality_criteria_updated_at
  BEFORE UPDATE ON recording_quality_criteria
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_recording_evaluations_updated_at
  BEFORE UPDATE ON recording_evaluations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
