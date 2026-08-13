/*
  # Create RolePlay Task Assignments and Sessions Tables

  1. New Tables
    - `roleplay_assignments`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `agent_id` (uuid, references ai_agents)
      - `assigned_to` (uuid, references auth.users - the user who must complete the session)
      - `assigned_by` (uuid, references auth.users - the admin who created the assignment)
      - `title` (text, assignment title)
      - `description` (text, optional instructions)
      - `due_date` (timestamptz, optional deadline)
      - `status` (text: pending, in_progress, completed, expired)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `roleplay_sessions`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `assignment_id` (uuid, references roleplay_assignments)
      - `user_id` (uuid, references auth.users - the user who completed the session)
      - `agent_id` (uuid, references ai_agents)
      - `status` (text: in_progress, completed, abandoned)
      - `started_at` (timestamptz)
      - `completed_at` (timestamptz)
      - `duration_seconds` (integer)
      - `score` (integer, 0-100 optional evaluation score)
      - `notes` (text, optional feedback/notes)
      - `transcript` (jsonb, conversation transcript)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Policies for tenant-scoped access
    - Admin/superadmin can create assignments
    - Users can view their own assignments and sessions

  3. Indexes
    - tenant_id on both tables
    - assigned_to on roleplay_assignments
    - user_id on roleplay_sessions
    - assignment_id on roleplay_sessions
*/

-- Create roleplay_assignments table
CREATE TABLE IF NOT EXISTS roleplay_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  assigned_to uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text DEFAULT '',
  due_date timestamptz,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),

  CONSTRAINT roleplay_assignments_status_check
    CHECK (status IN ('pending', 'in_progress', 'completed', 'expired'))
);

-- Create roleplay_sessions table
CREATE TABLE IF NOT EXISTS roleplay_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES roleplay_assignments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress',
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  duration_seconds integer DEFAULT 0,
  score integer,
  notes text DEFAULT '',
  transcript jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),

  CONSTRAINT roleplay_sessions_status_check
    CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  CONSTRAINT roleplay_sessions_score_check
    CHECK (score IS NULL OR (score >= 0 AND score <= 100))
);

-- Enable RLS
ALTER TABLE roleplay_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE roleplay_sessions ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_roleplay_assignments_tenant ON roleplay_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_assignments_assigned_to ON roleplay_assignments(assigned_to);
CREATE INDEX IF NOT EXISTS idx_roleplay_assignments_agent ON roleplay_assignments(agent_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_sessions_tenant ON roleplay_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_sessions_user ON roleplay_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_roleplay_sessions_assignment ON roleplay_sessions(assignment_id);

-- RLS Policies for roleplay_assignments

-- Admin/superadmin can view all assignments in their tenant
CREATE POLICY "Admins can view tenant assignments"
  ON roleplay_assignments FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Users can view their own assignments
CREATE POLICY "Users can view own assignments"
  ON roleplay_assignments FOR SELECT
  TO authenticated
  USING (assigned_to = auth.uid());

-- Admin/superadmin can create assignments
CREATE POLICY "Admins can create assignments"
  ON roleplay_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    assigned_by = auth.uid()
    AND tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Admin/superadmin can update assignments in their tenant
CREATE POLICY "Admins can update tenant assignments"
  ON roleplay_assignments FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Users can update status on their own assignments
CREATE POLICY "Users can update own assignment status"
  ON roleplay_assignments FOR UPDATE
  TO authenticated
  USING (assigned_to = auth.uid())
  WITH CHECK (assigned_to = auth.uid());

-- Admin/superadmin can delete assignments
CREATE POLICY "Admins can delete tenant assignments"
  ON roleplay_assignments FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- RLS Policies for roleplay_sessions

-- Admin/superadmin can view all sessions in their tenant
CREATE POLICY "Admins can view tenant sessions"
  ON roleplay_sessions FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Users can view their own sessions
CREATE POLICY "Users can view own sessions"
  ON roleplay_sessions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Users can create sessions for their own assignments
CREATE POLICY "Users can create own sessions"
  ON roleplay_sessions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can update their own sessions
CREATE POLICY "Users can update own sessions"
  ON roleplay_sessions FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
