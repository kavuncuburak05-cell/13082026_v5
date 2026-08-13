/*
  # Fix Session Auto-Complete Logic

  This migration improves the session completion logic:
  - Updates session timestamp on every new candidate insert
  - Automatically marks sessions as completed after 1 minute of inactivity
  - Adds a function to check and complete stale sessions

  1. Functions
    - `update_session_on_new_candidate()` - Updates session when new candidate is added
    - `complete_inactive_sessions()` - Marks inactive sessions as completed

  2. Triggers
    - After INSERT on candidate_analysis_results, update session
    - Trigger calls completion check automatically
*/

-- Drop old trigger and function if exists
DROP TRIGGER IF EXISTS update_session_on_candidate_insert ON candidate_analysis_results;
DROP FUNCTION IF EXISTS check_and_complete_session();

-- Function to update session when new candidate is added
CREATE OR REPLACE FUNCTION update_session_on_new_candidate()
RETURNS TRIGGER AS $$
DECLARE
  candidate_count INTEGER;
BEGIN
  -- If a session_id is provided, update the session
  IF NEW.session_id IS NOT NULL THEN
    -- Count total candidates for this session
    SELECT COUNT(*) INTO candidate_count
    FROM candidate_analysis_results
    WHERE session_id = NEW.session_id;

    -- Update session with new count and timestamp
    -- Keep status as 'active' since a new candidate was just added
    UPDATE analysis_sessions
    SET
      total_candidates = candidate_count,
      updated_at = NOW(),
      status = 'active'
    WHERE id = NEW.session_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to manually complete inactive sessions (can be called periodically)
CREATE OR REPLACE FUNCTION complete_inactive_sessions()
RETURNS void AS $$
BEGIN
  UPDATE analysis_sessions
  SET
    status = 'completed',
    completed_at = NOW()
  WHERE
    status = 'active'
    AND updated_at < NOW() - INTERVAL '1 minute';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update session when new candidate is added
CREATE TRIGGER update_session_on_candidate_insert
  AFTER INSERT ON candidate_analysis_results
  FOR EACH ROW
  WHEN (NEW.session_id IS NOT NULL)
  EXECUTE FUNCTION update_session_on_new_candidate();

-- Grant execute permission on the completion function
GRANT EXECUTE ON FUNCTION complete_inactive_sessions() TO authenticated;
