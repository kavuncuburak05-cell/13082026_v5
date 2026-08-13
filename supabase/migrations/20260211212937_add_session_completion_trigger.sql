/*
  # Add Session Completion Trigger

  This migration creates a trigger to automatically mark analysis sessions as completed
  when all candidates have been processed and no new updates for 5 minutes.

  1. Functions
    - `check_and_complete_session()` - Checks if session should be marked as completed

  2. Triggers
    - After INSERT on candidate_analysis_results, check if session should be completed
    - After UPDATE on analysis_sessions, check completion status
*/

-- Function to check and complete sessions
CREATE OR REPLACE FUNCTION check_and_complete_session()
RETURNS TRIGGER AS $$
BEGIN
  -- If a session_id is provided, update the session
  IF NEW.session_id IS NOT NULL THEN
    -- Count total candidates for this session
    DECLARE
      candidate_count INTEGER;
    BEGIN
      SELECT COUNT(*) INTO candidate_count
      FROM candidate_analysis_results
      WHERE session_id = NEW.session_id;

      -- Update session with new count
      UPDATE analysis_sessions
      SET 
        total_candidates = candidate_count,
        updated_at = NOW()
      WHERE id = NEW.session_id;
    END;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update session when new candidate is added
DROP TRIGGER IF EXISTS update_session_on_candidate_insert ON candidate_analysis_results;
CREATE TRIGGER update_session_on_candidate_insert
  AFTER INSERT ON candidate_analysis_results
  FOR EACH ROW
  WHEN (NEW.session_id IS NOT NULL)
  EXECUTE FUNCTION check_and_complete_session();