/*
  # Create training_video_quizzes junction table and auto-assign trigger

  1. New Tables
    - `training_video_quizzes`
      - `id` (uuid, primary key)
      - `training_video_id` (uuid, references training_videos)
      - `quiz_id` (uuid, references quizzes)
      - `tenant_id` (uuid, references tenants)
      - `created_at` (timestamptz)
    - Unique constraint on (training_video_id, quiz_id) to prevent duplicates

  2. Security
    - Enable RLS on `training_video_quizzes`
    - Policies for authenticated users within same tenant
    - Admin/superadmin can manage, users can read

  3. New Function & Trigger
    - `auto_assign_quiz_on_training_complete()` trigger function
    - Fires when training_progress.is_completed changes to true
    - Looks up training_video_quizzes junction to find linked quizzes
    - Creates quiz_assignments for the user who completed the training
    - Only assigns if user doesn't already have that quiz assigned

  4. Notes
    - Allows linking multiple quizzes to a single training video
    - When a user completes the training (reaches 95% progress), linked quizzes are auto-assigned
*/

-- Create junction table for training videos <-> quizzes
CREATE TABLE IF NOT EXISTS training_video_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_video_id uuid NOT NULL REFERENCES training_videos(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(training_video_id, quiz_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_training_video_quizzes_video ON training_video_quizzes(training_video_id);
CREATE INDEX IF NOT EXISTS idx_training_video_quizzes_quiz ON training_video_quizzes(quiz_id);
CREATE INDEX IF NOT EXISTS idx_training_video_quizzes_tenant ON training_video_quizzes(tenant_id);

-- Enable RLS
ALTER TABLE training_video_quizzes ENABLE ROW LEVEL SECURITY;

-- Select policy: authenticated users can read quiz links in their tenant
CREATE POLICY "Users can view training video quizzes in their tenant"
  ON training_video_quizzes
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid()
    )
  );

-- Insert policy: admin/superadmin can link quizzes
CREATE POLICY "Admins can link quizzes to training videos"
  ON training_video_quizzes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up 
      WHERE up.id = auth.uid() 
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Delete policy: admin/superadmin can unlink quizzes
CREATE POLICY "Admins can unlink quizzes from training videos"
  ON training_video_quizzes
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up 
      WHERE up.id = auth.uid() 
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Create trigger function for auto-assigning quizzes when training is completed
CREATE OR REPLACE FUNCTION auto_assign_quiz_on_training_complete()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if is_completed changed to true
  IF NEW.is_completed = true AND (OLD.is_completed IS DISTINCT FROM true) THEN
    -- Insert quiz assignments for all quizzes linked to this training video
    INSERT INTO quiz_assignments (tenant_id, quiz_id, assigned_to, assigned_by, start_date, status)
    SELECT 
      NEW.tenant_id,
      tvq.quiz_id,
      NEW.user_id,
      NEW.user_id,
      now(),
      'available'
    FROM training_video_quizzes tvq
    JOIN quizzes q ON q.id = tvq.quiz_id
    WHERE tvq.training_video_id = NEW.training_video_id
      AND tvq.tenant_id = NEW.tenant_id
      AND q.is_active = true
      -- Prevent duplicate assignments
      AND NOT EXISTS (
        SELECT 1 FROM quiz_assignments qa
        WHERE qa.quiz_id = tvq.quiz_id
          AND qa.assigned_to = NEW.user_id
          AND qa.tenant_id = NEW.tenant_id
      );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger on training_progress
DROP TRIGGER IF EXISTS trg_auto_assign_quiz_on_training_complete ON training_progress;

CREATE TRIGGER trg_auto_assign_quiz_on_training_complete
  AFTER UPDATE ON training_progress
  FOR EACH ROW
  WHEN (NEW.is_completed = true AND OLD.is_completed IS DISTINCT FROM true)
  EXECUTE FUNCTION auto_assign_quiz_on_training_complete();
