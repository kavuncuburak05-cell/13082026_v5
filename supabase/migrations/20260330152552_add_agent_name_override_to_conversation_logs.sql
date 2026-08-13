/*
  # Add per-call agent name override to conversation_logs

  1. Modified Tables
    - `conversation_logs`
      - `agent_name_override` (text, nullable) - custom display name set by superadmin for individual calls

  2. Notes
    - This allows superadmin to override agent_name on a per-call basis
    - NULL means use the original agent_name
    - No separate table needed - simple column addition
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'agent_name_override'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN agent_name_override text DEFAULT NULL;
  END IF;
END $$;
