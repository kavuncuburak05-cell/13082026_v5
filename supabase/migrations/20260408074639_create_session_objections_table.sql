/*
  # Create session objections table for SaiPlay results feedback

  1. New Tables
    - `roleplay_session_objections`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `session_id` (uuid, FK to roleplay_sessions)
      - `user_id` (uuid, FK to auth.users) - the user who submits the objection
      - `assigned_by` (uuid, FK to auth.users) - the admin/manager who assigned the task (notification target)
      - `objection_reason` (text) - reason for objection
      - `objection_detail` (text) - detailed feedback
      - `status` (text) - pending, reviewed, accepted, rejected
      - `reviewer_id` (uuid, nullable, FK to auth.users) - the person who reviews the objection
      - `reviewer_note` (text) - reviewer's response
      - `reviewed_at` (timestamptz, nullable)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `roleplay_session_objections` table
    - Users can insert their own objections
    - Users can view their own objections
    - Admins/superadmins can view all objections in their tenant
    - Admins/superadmins can update objection status
    - Assigned_by user can view objections for their assignments
*/

CREATE TABLE IF NOT EXISTS roleplay_session_objections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  objection_reason text NOT NULL DEFAULT '',
  objection_detail text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'accepted', 'rejected')),
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_note text NOT NULL DEFAULT '',
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE roleplay_session_objections ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_session_objections_tenant ON roleplay_session_objections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_session_objections_session ON roleplay_session_objections(session_id);
CREATE INDEX IF NOT EXISTS idx_session_objections_user ON roleplay_session_objections(user_id);
CREATE INDEX IF NOT EXISTS idx_session_objections_assigned_by ON roleplay_session_objections(assigned_by);
CREATE INDEX IF NOT EXISTS idx_session_objections_status ON roleplay_session_objections(status);

CREATE POLICY "Users can insert own objections"
  ON roleplay_session_objections
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can view own objections"
  ON roleplay_session_objections
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR auth.uid() = assigned_by
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = roleplay_session_objections.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update objections in their tenant"
  ON roleplay_session_objections
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = roleplay_session_objections.tenant_id
      AND role IN ('admin', 'superadmin')
    )
    OR auth.uid() = assigned_by
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = roleplay_session_objections.tenant_id
      AND role IN ('admin', 'superadmin')
    )
    OR auth.uid() = assigned_by
  );

CREATE POLICY "Admins can delete objections in their tenant"
  ON roleplay_session_objections
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = roleplay_session_objections.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );
