/*
  # Create training assignments and progress tracking tables

  1. New Tables
    - `training_assignments`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `training_video_id` (uuid, references training_videos)
      - `assigned_to` (uuid, references auth.users - the learner)
      - `assigned_by` (uuid, references auth.users - the admin)
      - `title` (text, assignment title)
      - `description` (text, optional notes)
      - `due_date` (timestamptz, optional deadline)
      - `status` (text: pending, in_progress, completed)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `training_progress`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `assignment_id` (uuid, references training_assignments)
      - `user_id` (uuid, references auth.users)
      - `training_video_id` (uuid, references training_videos)
      - `watched_seconds` (integer, how many seconds watched so far)
      - `total_seconds` (integer, total duration of content)
      - `progress_percent` (numeric, calculated percentage 0-100)
      - `is_completed` (boolean, whether user finished the content)
      - `completed_at` (timestamptz, when marked complete)
      - `last_position_seconds` (integer, resume position)
      - `last_watched_at` (timestamptz, last activity timestamp)
      - `watch_sessions_count` (integer, how many times user opened it)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Admins can create/update/delete assignments
    - Users can view their own assignments
    - Users can update their own progress
    - Admins can view all progress in their tenant

  3. Notes
    - Assignments link a training content to a user
    - Progress tracks detailed watch/read activity
    - last_position_seconds enables resume functionality
*/

CREATE TABLE IF NOT EXISTS training_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  training_video_id uuid NOT NULL REFERENCES training_videos(id) ON DELETE CASCADE,
  assigned_to uuid NOT NULL REFERENCES auth.users(id),
  assigned_by uuid NOT NULL REFERENCES auth.users(id),
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  due_date timestamptz,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE training_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own training assignments"
  ON training_assignments
  FOR SELECT
  TO authenticated
  USING (
    assigned_to = auth.uid()
    OR (
      tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
      AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admin can insert training assignments"
  ON training_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admin can update training assignments"
  ON training_assignments
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  )
  WITH CHECK (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admin can delete training assignments"
  ON training_assignments
  FOR DELETE
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE INDEX IF NOT EXISTS idx_training_assignments_tenant ON training_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_training_assignments_assigned_to ON training_assignments(assigned_to);
CREATE INDEX IF NOT EXISTS idx_training_assignments_video ON training_assignments(training_video_id);

CREATE TABLE IF NOT EXISTS training_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  assignment_id uuid REFERENCES training_assignments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  training_video_id uuid NOT NULL REFERENCES training_videos(id) ON DELETE CASCADE,
  watched_seconds integer NOT NULL DEFAULT 0,
  total_seconds integer NOT NULL DEFAULT 0,
  progress_percent numeric(5,2) NOT NULL DEFAULT 0,
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  last_position_seconds integer NOT NULL DEFAULT 0,
  last_watched_at timestamptz DEFAULT now(),
  watch_sessions_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE training_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own training progress"
  ON training_progress
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
      AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can insert own training progress"
  ON training_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can update own training progress"
  ON training_progress
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admin can delete training progress"
  ON training_progress
  FOR DELETE
  TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE INDEX IF NOT EXISTS idx_training_progress_user ON training_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_training_progress_assignment ON training_progress(assignment_id);
CREATE INDEX IF NOT EXISTS idx_training_progress_video ON training_progress(training_video_id);
CREATE INDEX IF NOT EXISTS idx_training_progress_tenant ON training_progress(tenant_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_training_progress_unique_assignment
  ON training_progress(assignment_id, user_id) WHERE assignment_id IS NOT NULL;
