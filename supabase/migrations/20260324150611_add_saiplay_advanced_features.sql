/*
  # Add Advanced SaiPlay Features

  1. New Tables
    - `roleplay_certificates` - Digital certificates for completed scenarios
    - `roleplay_feedback_notes` - AI feedback per transcript message
    - `roleplay_team_sessions` - Group simulation sessions
    - `roleplay_team_participants` - Participants in team sessions
    - `roleplay_development_plans` - Personal growth plans
    - `roleplay_scenario_templates` - Marketplace of scenario templates

  2. Modified Tables
    - `roleplay_assignments` - Added difficulty column
    - `roleplay_sessions` - Added ai_feedback and quality_score columns
    - `ai_agents` - Added difficulty_level and scenario_category columns

  3. Security
    - RLS enabled on all new tables
    - Tenant-scoped access for all data
    - Role-based policies (admin/user separation)

  4. Indexes
    - Leaderboard-optimized indexes on sessions
    - Category and difficulty filtering indexes on templates
*/

-- ============================================
-- 1. CERTIFICATES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS roleplay_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES roleplay_assignments(id) ON DELETE CASCADE,
  certificate_code text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  title text NOT NULL,
  score integer NOT NULL DEFAULT 0,
  issued_at timestamptz DEFAULT now(),
  expires_at timestamptz
);

ALTER TABLE roleplay_certificates ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_roleplay_certificates_tenant ON roleplay_certificates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_certificates_user ON roleplay_certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_certificates_code ON roleplay_certificates(certificate_code);

CREATE POLICY "Admins can view tenant certificates"
  ON roleplay_certificates FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Users can view own certificates"
  ON roleplay_certificates FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can create certificates"
  ON roleplay_certificates FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Users can create own certificates"
  ON roleplay_certificates FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can delete certificates"
  ON roleplay_certificates FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

-- ============================================
-- 2. FEEDBACK NOTES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS roleplay_feedback_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
  message_index integer NOT NULL DEFAULT 0,
  note_text text NOT NULL,
  note_type text NOT NULL DEFAULT 'improvement',
  created_at timestamptz DEFAULT now(),
  CONSTRAINT roleplay_feedback_notes_type_check CHECK (note_type IN ('improvement','positive','warning'))
);

ALTER TABLE roleplay_feedback_notes ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_roleplay_feedback_notes_session ON roleplay_feedback_notes(session_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_feedback_notes_tenant ON roleplay_feedback_notes(tenant_id);

CREATE POLICY "Admins can view tenant feedback notes"
  ON roleplay_feedback_notes FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Users can view own session feedback"
  ON roleplay_feedback_notes FOR SELECT TO authenticated
  USING (session_id IN (SELECT rs.id FROM roleplay_sessions rs WHERE rs.user_id = auth.uid()));

CREATE POLICY "Authenticated users can create feedback notes"
  ON roleplay_feedback_notes FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid()));

-- ============================================
-- 3. TEAM SESSIONS TABLE (create before participants)
-- ============================================
CREATE TABLE IF NOT EXISTS roleplay_team_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text DEFAULT '',
  agent_id uuid REFERENCES ai_agents(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'scheduled',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  max_participants integer NOT NULL DEFAULT 5,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT roleplay_team_sessions_status_check CHECK (status IN ('scheduled','in_progress','completed','cancelled'))
);

ALTER TABLE roleplay_team_sessions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_roleplay_team_sessions_tenant ON roleplay_team_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_team_sessions_created_by ON roleplay_team_sessions(created_by);

-- ============================================
-- 4. TEAM PARTICIPANTS TABLE (after team_sessions)
-- ============================================
CREATE TABLE IF NOT EXISTS roleplay_team_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_session_id uuid NOT NULL REFERENCES roleplay_team_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_name text NOT NULL DEFAULT 'participant',
  joined_at timestamptz DEFAULT now(),
  score integer,
  CONSTRAINT roleplay_team_participants_unique UNIQUE(team_session_id, user_id),
  CONSTRAINT roleplay_team_participants_score_check CHECK (score IS NULL OR (score >= 0 AND score <= 100))
);

ALTER TABLE roleplay_team_participants ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_roleplay_team_participants_session ON roleplay_team_participants(team_session_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_team_participants_user ON roleplay_team_participants(user_id);

-- Now add RLS for team_sessions (can reference team_participants now)
CREATE POLICY "Admins can view tenant team sessions"
  ON roleplay_team_sessions FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Participants can view their team sessions"
  ON roleplay_team_sessions FOR SELECT TO authenticated
  USING (id IN (SELECT rtp.team_session_id FROM roleplay_team_participants rtp WHERE rtp.user_id = auth.uid()) OR created_by = auth.uid());

CREATE POLICY "Admins can create team sessions"
  ON roleplay_team_sessions FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Admins can update team sessions"
  ON roleplay_team_sessions FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')))
  WITH CHECK (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Admins can delete team sessions"
  ON roleplay_team_sessions FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

-- Team participants RLS
CREATE POLICY "Admins can view tenant team participants"
  ON roleplay_team_participants FOR SELECT TO authenticated
  USING (team_session_id IN (SELECT rts.id FROM roleplay_team_sessions rts WHERE rts.tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin'))));

CREATE POLICY "Users can view own participation"
  ON roleplay_team_participants FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can add participants"
  ON roleplay_team_participants FOR INSERT TO authenticated
  WITH CHECK (team_session_id IN (SELECT rts.id FROM roleplay_team_sessions rts WHERE rts.tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin'))));

CREATE POLICY "Admins can update participants"
  ON roleplay_team_participants FOR UPDATE TO authenticated
  USING (team_session_id IN (SELECT rts.id FROM roleplay_team_sessions rts WHERE rts.tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin'))))
  WITH CHECK (team_session_id IN (SELECT rts.id FROM roleplay_team_sessions rts WHERE rts.tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin'))));

CREATE POLICY "Admins can remove participants"
  ON roleplay_team_participants FOR DELETE TO authenticated
  USING (team_session_id IN (SELECT rts.id FROM roleplay_team_sessions rts WHERE rts.tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin'))));

-- ============================================
-- 5. DEVELOPMENT PLANS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS roleplay_development_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text DEFAULT '',
  weak_areas jsonb DEFAULT '[]'::jsonb,
  recommended_scenarios jsonb DEFAULT '[]'::jsonb,
  progress_percentage integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT roleplay_dev_plans_status_check CHECK (status IN ('active','completed','archived')),
  CONSTRAINT roleplay_dev_plans_progress_check CHECK (progress_percentage >= 0 AND progress_percentage <= 100)
);

ALTER TABLE roleplay_development_plans ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_roleplay_dev_plans_tenant ON roleplay_development_plans(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_dev_plans_user ON roleplay_development_plans(user_id);

CREATE POLICY "Admins can view tenant development plans"
  ON roleplay_development_plans FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Users can view own development plans"
  ON roleplay_development_plans FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Authenticated can create development plans"
  ON roleplay_development_plans FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid()));

CREATE POLICY "Users can update own development plans"
  ON roleplay_development_plans FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')))
  WITH CHECK (user_id = auth.uid() OR tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Admins can delete development plans"
  ON roleplay_development_plans FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

-- ============================================
-- 6. SCENARIO TEMPLATES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS roleplay_scenario_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text DEFAULT '',
  category text NOT NULL DEFAULT 'custom',
  difficulty text NOT NULL DEFAULT 'medium',
  persona_template text DEFAULT '',
  task_properties_template text DEFAULT '',
  tags jsonb DEFAULT '[]'::jsonb,
  usage_count integer NOT NULL DEFAULT 0,
  rating numeric(3,2) DEFAULT 0,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT roleplay_templates_category_check CHECK (category IN ('sales','support','interview','technical','custom')),
  CONSTRAINT roleplay_templates_difficulty_check CHECK (difficulty IN ('easy','medium','hard')),
  CONSTRAINT roleplay_templates_rating_check CHECK (rating >= 0 AND rating <= 5)
);

ALTER TABLE roleplay_scenario_templates ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_roleplay_templates_tenant ON roleplay_scenario_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_templates_category ON roleplay_scenario_templates(category);
CREATE INDEX IF NOT EXISTS idx_roleplay_templates_difficulty ON roleplay_scenario_templates(difficulty);
CREATE INDEX IF NOT EXISTS idx_roleplay_templates_public ON roleplay_scenario_templates(is_public);

CREATE POLICY "Users can view own tenant templates"
  ON roleplay_scenario_templates FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid()));

CREATE POLICY "Users can view public templates"
  ON roleplay_scenario_templates FOR SELECT TO authenticated
  USING (is_public = true);

CREATE POLICY "Admins can create templates"
  ON roleplay_scenario_templates FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid()));

CREATE POLICY "Admins can update own tenant templates"
  ON roleplay_scenario_templates FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')))
  WITH CHECK (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

CREATE POLICY "Admins can delete own tenant templates"
  ON roleplay_scenario_templates FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid() AND up.role IN ('admin','superadmin')));

-- ============================================
-- 7. ADD COLUMNS TO EXISTING TABLES
-- ============================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'roleplay_assignments' AND column_name = 'difficulty') THEN
    ALTER TABLE roleplay_assignments ADD COLUMN difficulty text DEFAULT 'medium';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'roleplay_sessions' AND column_name = 'ai_feedback') THEN
    ALTER TABLE roleplay_sessions ADD COLUMN ai_feedback jsonb DEFAULT '[]'::jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'roleplay_sessions' AND column_name = 'quality_score') THEN
    ALTER TABLE roleplay_sessions ADD COLUMN quality_score jsonb DEFAULT '{}'::jsonb;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_agents' AND column_name = 'difficulty_level') THEN
    ALTER TABLE ai_agents ADD COLUMN difficulty_level text DEFAULT 'medium';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_agents' AND column_name = 'scenario_category') THEN
    ALTER TABLE ai_agents ADD COLUMN scenario_category text DEFAULT 'custom';
  END IF;
END $$;

-- ============================================
-- 8. LEADERBOARD OPTIMIZED INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_roleplay_sessions_score ON roleplay_sessions(tenant_id, score DESC NULLS LAST) WHERE status = 'completed' AND score IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_roleplay_sessions_completed_at ON roleplay_sessions(completed_at DESC) WHERE status = 'completed';
