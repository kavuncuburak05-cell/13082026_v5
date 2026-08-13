/*
  # Robust auto-assignment of training videos and quizzes on scenario completion

  Problem
  -------
  Users reported that after completing a scenario in SaiPlay, the auto-assigned
  training and quiz did not appear. The previous trigger skipped assignment
  whenever ANY prior assignment existed for the (user, training/quiz, tenant)
  triple — including already-completed ones — so repeat completions never
  produced a fresh assignment.

  Additionally, the trigger only fired on UPDATE, so a session inserted with
  status='completed' directly was silently ignored.

  Fix
  ---
  1. Skip only if there is an OPEN (pending / in_progress / available) assignment
     for the same training/quiz. Previously-completed assignments no longer
     block a new one.
  2. Fire on both INSERT and UPDATE, so the assignment logic runs regardless of
     how the row reached 'completed'.
  3. Wrap logic in a BEGIN/EXCEPTION block so any failure raises a WARNING but
     does not roll back the session update itself.
  4. Set SECURITY DEFINER + explicit search_path for safety.
*/

CREATE OR REPLACE FUNCTION auto_assign_training_on_scenario_complete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'completed' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'completed') THEN
    BEGIN
      INSERT INTO training_assignments (tenant_id, training_video_id, assigned_to, assigned_by, title, description, status)
      SELECT
        NEW.tenant_id,
        tvs.training_video_id,
        NEW.user_id,
        NEW.user_id,
        tv.title,
        'Senaryo tamamlandiktan sonra otomatik atandi',
        'pending'
      FROM training_video_scenarios tvs
      JOIN training_videos tv ON tv.id = tvs.training_video_id
      WHERE tvs.agent_id = NEW.agent_id
        AND tvs.tenant_id = NEW.tenant_id
        AND tv.is_active = true
        AND NOT EXISTS (
          SELECT 1 FROM training_assignments ta
          WHERE ta.training_video_id = tvs.training_video_id
            AND ta.assigned_to = NEW.user_id
            AND ta.tenant_id = NEW.tenant_id
            AND ta.status IN ('pending', 'in_progress')
        );

      INSERT INTO quiz_assignments (tenant_id, quiz_id, assigned_to, assigned_by, start_date, status)
      SELECT
        NEW.tenant_id,
        tvq.quiz_id,
        NEW.user_id,
        NEW.user_id,
        now(),
        'available'
      FROM training_video_scenarios tvs
      JOIN training_video_quizzes tvq ON tvq.training_video_id = tvs.training_video_id
        AND tvq.tenant_id = tvs.tenant_id
      JOIN quizzes q ON q.id = tvq.quiz_id
      WHERE tvs.agent_id = NEW.agent_id
        AND tvs.tenant_id = NEW.tenant_id
        AND q.is_active = true
        AND NOT EXISTS (
          SELECT 1 FROM quiz_assignments qa
          WHERE qa.quiz_id = tvq.quiz_id
            AND qa.assigned_to = NEW.user_id
            AND qa.tenant_id = NEW.tenant_id
            AND qa.status IN ('pending', 'in_progress', 'available')
        );
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'auto_assign_training_on_scenario_complete failed for session %: %', NEW.id, SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_assign_training_on_scenario_complete ON roleplay_sessions;
DROP TRIGGER IF EXISTS trg_auto_assign_training_on_scenario_complete_ins ON roleplay_sessions;

CREATE TRIGGER trg_auto_assign_training_on_scenario_complete
  AFTER UPDATE ON roleplay_sessions
  FOR EACH ROW
  WHEN (NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed')
  EXECUTE FUNCTION auto_assign_training_on_scenario_complete();

CREATE TRIGGER trg_auto_assign_training_on_scenario_complete_ins
  AFTER INSERT ON roleplay_sessions
  FOR EACH ROW
  WHEN (NEW.status = 'completed')
  EXECUTE FUNCTION auto_assign_training_on_scenario_complete();
