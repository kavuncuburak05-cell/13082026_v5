/*
  # Auto-assign training videos when a linked scenario is completed

  1. New Function
    - `auto_assign_training_on_scenario_complete()` trigger function
    - Fires when a roleplay_session status changes to 'completed'
    - Looks up training_video_scenarios junction to find linked training videos
    - Creates training_assignments for the user who completed the scenario
    - Only assigns if user doesn't already have that training assigned

  2. New Trigger
    - `trg_auto_assign_training_on_scenario_complete` on roleplay_sessions
    - Fires AFTER UPDATE when status changes to 'completed'

  3. Notes
    - Prevents duplicate assignments (checks existing assignments before inserting)
    - Uses the same tenant_id as the session for proper isolation
    - Assignment title auto-generated from training video title
*/

-- Create the trigger function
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
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger
DROP TRIGGER IF EXISTS trg_auto_assign_training_on_scenario_complete ON roleplay_sessions;

CREATE TRIGGER trg_auto_assign_training_on_scenario_complete
  AFTER UPDATE ON roleplay_sessions
  FOR EACH ROW
  WHEN (NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed')
  EXECUTE FUNCTION auto_assign_training_on_scenario_complete();
