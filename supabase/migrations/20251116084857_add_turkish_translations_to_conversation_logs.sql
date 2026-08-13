/*
  # Add Turkish Translation Fields to Conversation Logs

  1. Changes
    - Add `agent_name_tr` column for Turkish agent name
    - Add `summary_tr` column for Turkish summary
    - Add `status_tr` column for Turkish status
    - These columns will store Turkish translations of English content
  
  2. Notes
    - Existing data will have NULL values for Turkish fields
    - New records should populate both English and Turkish fields
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'agent_name_tr'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN agent_name_tr text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'summary_tr'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN summary_tr text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'status_tr'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN status_tr text;
  END IF;
END $$;
