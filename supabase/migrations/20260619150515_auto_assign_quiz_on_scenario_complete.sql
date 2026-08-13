/*
  # Auto-assign quizzes when a linked scenario is completed

  Updates the auto_assign_training_on_scenario_complete() trigger to also
  assign quizzes that are linked to the training videos (via training_video_quizzes).

  When a roleplay_session completes:
  1. Training videos linked to that scenario/agent are assigned (existing behavior)
  2. Quizzes linked to those training videos are now ALSO assigned (new behavior)
*/

-- Recreate the trigger function to include quiz auto-assignment
CREATE OR REPLACE FUNCTION auto_assign_training_on_scenario_complete()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if status changed to 'completed'
  IF NEW.status = 'completed' AND (OLD.status IS DISTINCT FROM 'completed') THEN
    -- Insert training assignments for all training videos linked to this agent/scenario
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
      -- Prevent duplicate assignments
      AND NOT EXISTS (
        SELECT 1 FROM training_assignments ta
        WHERE ta.training_video_id = tvs.training_video_id
          AND ta.assigned_to = NEW.user_id
          AND ta.tenant_id = NEW.tenant_id
      );

    -- Also auto-assign quizzes linked to those training videos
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
