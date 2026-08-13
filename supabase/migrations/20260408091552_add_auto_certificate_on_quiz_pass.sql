/*
  # Auto-award Certificate on Quiz Pass

  1. New Function
    - `handle_quiz_pass_certificate()` - trigger function that auto-creates a certificate 
      in `roleplay_certificates` when a user passes a quiz (quiz_attempts.passed = true)
    - Checks if a certificate already exists for the same user + quiz combo to avoid duplicates
    - Uses the quiz title as the certificate title
    - Sets certificate_type = 'quiz'

  2. New Trigger
    - `on_quiz_attempt_passed` - fires AFTER INSERT on quiz_attempts when passed = true

  3. Security
    - Function executes as SECURITY DEFINER to bypass RLS for certificate insertion
*/

CREATE OR REPLACE FUNCTION handle_quiz_pass_certificate()
RETURNS TRIGGER AS $$
DECLARE
  v_quiz_title text;
  v_user_name text;
  v_existing_cert uuid;
BEGIN
  IF NEW.passed = false THEN
    RETURN NEW;
  END IF;

  SELECT id INTO v_existing_cert
  FROM roleplay_certificates
  WHERE user_id = NEW.user_id
    AND tenant_id = NEW.tenant_id
    AND certificate_type = 'quiz'
    AND title = (SELECT title FROM quizzes WHERE id = NEW.quiz_id)
  LIMIT 1;

  IF v_existing_cert IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT title INTO v_quiz_title FROM quizzes WHERE id = NEW.quiz_id;
  SELECT COALESCE(full_name, email, '') INTO v_user_name FROM user_profiles WHERE id = NEW.user_id;

  INSERT INTO roleplay_certificates (
    tenant_id,
    user_id,
    session_id,
    assignment_id,
    title,
    score,
    certificate_type,
    recipient_name,
    description
  ) VALUES (
    NEW.tenant_id,
    NEW.user_id,
    NULL,
    NEW.assignment_id,
    COALESCE(v_quiz_title, 'Quiz Certificate'),
    NEW.percentage,
    'quiz',
    COALESCE(v_user_name, ''),
    'Quiz: ' || COALESCE(v_quiz_title, '') || ' - Score: ' || NEW.percentage || '%'
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_quiz_attempt_passed'
  ) THEN
    DROP TRIGGER on_quiz_attempt_passed ON quiz_attempts;
  END IF;
END $$;

CREATE TRIGGER on_quiz_attempt_passed
  AFTER INSERT ON quiz_attempts
  FOR EACH ROW
  WHEN (NEW.passed = true)
  EXECUTE FUNCTION handle_quiz_pass_certificate();
