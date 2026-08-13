/*
  # Create Quiz System Tables

  1. New Tables
    - `quizzes`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `created_by` (uuid, FK to auth.users)
      - `agent_id` (uuid, FK to ai_agents, nullable) - optional link to an AI agent/scenario
      - `title` (text) - quiz title
      - `description` (text) - quiz description
      - `is_ai_generated` (boolean) - whether AI generated the questions
      - `time_limit_minutes` (integer, nullable) - optional time limit
      - `passing_score` (integer) - minimum passing percentage (0-100)
      - `is_active` (boolean) - whether quiz is available
      - `question_count` (integer) - cached count of questions
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `quiz_questions`
      - `id` (uuid, primary key)
      - `quiz_id` (uuid, FK to quizzes)
      - `question_text` (text) - the question
      - `question_type` (text) - 'multiple_choice', 'true_false', 'open_ended'
      - `options` (jsonb) - array of option objects [{text, isCorrect}]
      - `correct_answer` (text) - for open-ended questions
      - `explanation` (text, nullable) - explanation of the correct answer
      - `points` (integer) - point value of the question
      - `sort_order` (integer) - display order
      - `created_at` (timestamptz)

    - `quiz_assignments`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants)
      - `quiz_id` (uuid, FK to quizzes)
      - `assigned_to` (uuid, FK to auth.users) - user receiving the quiz
      - `assigned_by` (uuid, FK to auth.users) - admin who assigned
      - `start_date` (timestamptz) - when the quiz becomes available
      - `due_date` (timestamptz, nullable) - deadline for completion
      - `status` (text) - 'pending', 'available', 'in_progress', 'completed', 'expired'
      - `created_at` (timestamptz)

    - `quiz_attempts`
      - `id` (uuid, primary key)
      - `assignment_id` (uuid, FK to quiz_assignments)
      - `quiz_id` (uuid, FK to quizzes)
      - `user_id` (uuid, FK to auth.users)
      - `tenant_id` (uuid, FK to tenants)
      - `answers` (jsonb) - user's answers [{questionId, answer, isCorrect, points}]
      - `score` (integer) - total points earned
      - `max_score` (integer) - total possible points
      - `percentage` (integer) - score percentage
      - `passed` (boolean) - whether user met passing_score
      - `started_at` (timestamptz)
      - `completed_at` (timestamptz, nullable)
      - `time_spent_seconds` (integer, nullable)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Policies for tenant-scoped access
    - Admin-only create/update/delete for quizzes and assignments
    - Users can read their own assignments and submit attempts
*/

-- Quizzes table
CREATE TABLE IF NOT EXISTS quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  agent_id uuid REFERENCES ai_agents(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_ai_generated boolean NOT NULL DEFAULT false,
  time_limit_minutes integer,
  passing_score integer NOT NULL DEFAULT 70,
  is_active boolean NOT NULL DEFAULT true,
  question_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view quizzes in their tenant"
  ON quizzes FOR SELECT TO authenticated
  USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Admins can insert quizzes in their tenant"
  ON quizzes FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can update quizzes in their tenant"
  ON quizzes FOR UPDATE TO authenticated
  USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin'))
  WITH CHECK (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin'));

CREATE POLICY "Admins can delete quizzes in their tenant"
  ON quizzes FOR DELETE TO authenticated
  USING (tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin'));

-- Quiz questions table
CREATE TABLE IF NOT EXISTS quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_text text NOT NULL,
  question_type text NOT NULL DEFAULT 'multiple_choice',
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_answer text,
  explanation text,
  points integer NOT NULL DEFAULT 10,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_question_type CHECK (question_type IN ('multiple_choice', 'true_false', 'open_ended'))
);

ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view questions for quizzes in their tenant"
  ON quiz_questions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_questions.quiz_id
    AND q.tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  ));

CREATE POLICY "Admins can insert questions"
  ON quiz_questions FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_questions.quiz_id
    AND q.tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  ));

CREATE POLICY "Admins can update questions"
  ON quiz_questions FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_questions.quiz_id
    AND q.tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_questions.quiz_id
    AND q.tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  ));

CREATE POLICY "Admins can delete questions"
  ON quiz_questions FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_questions.quiz_id
    AND q.tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  ));

-- Quiz assignments table
CREATE TABLE IF NOT EXISTS quiz_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  assigned_to uuid NOT NULL REFERENCES auth.users(id),
  assigned_by uuid NOT NULL REFERENCES auth.users(id),
  start_date timestamptz NOT NULL DEFAULT now(),
  due_date timestamptz,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_assignment_status CHECK (status IN ('pending', 'available', 'in_progress', 'completed', 'expired'))
);

ALTER TABLE quiz_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own quiz assignments"
  ON quiz_assignments FOR SELECT TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (
      assigned_to = auth.uid()
      OR (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can insert quiz assignments"
  ON quiz_assignments FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can update quiz assignments"
  ON quiz_assignments FOR UPDATE TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (
      assigned_to = auth.uid()
      OR (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Admins can delete quiz assignments"
  ON quiz_assignments FOR DELETE TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

-- Quiz attempts table
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid REFERENCES quiz_assignments(id) ON DELETE SET NULL,
  quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  score integer NOT NULL DEFAULT 0,
  max_score integer NOT NULL DEFAULT 0,
  percentage integer NOT NULL DEFAULT 0,
  passed boolean NOT NULL DEFAULT false,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  time_spent_seconds integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own attempts"
  ON quiz_attempts FOR SELECT TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
    AND (
      user_id = auth.uid()
      OR (SELECT role FROM user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can insert their own attempts"
  ON quiz_attempts FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can update their own attempts"
  ON quiz_attempts FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()))
  WITH CHECK (user_id = auth.uid() AND tenant_id = (SELECT tenant_id FROM user_profiles WHERE id = auth.uid()));

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_quizzes_tenant ON quizzes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_agent ON quizzes(agent_id);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_assignments_tenant ON quiz_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quiz_assignments_user ON quiz_assignments(assigned_to);
CREATE INDEX IF NOT EXISTS idx_quiz_assignments_quiz ON quiz_assignments(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON quiz_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz ON quiz_attempts(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_assignment ON quiz_attempts(assignment_id);
