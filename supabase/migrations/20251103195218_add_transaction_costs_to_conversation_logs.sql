/*
  # Add Transaction Cost Fields to Conversation Logs

  1. Changes
    - Add `credits_call` (integer) - Credits used for the call
    - Add `credits_llm` (integer) - Credits used for LLM
    - Add `llm_cost_per_min` (numeric) - LLM cost per minute
    - Add `llm_cost_total` (numeric) - Total LLM cost
    - Add `connection_duration` (integer) - Call duration in seconds

  2. Notes
    - These fields store cost and usage metrics from ElevenLabs
    - Helps track conversation costs and resource usage
    - All fields are optional (nullable) for backward compatibility
*/

-- Add transaction cost fields to conversation_logs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'credits_call'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN credits_call integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'credits_llm'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN credits_llm integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'llm_cost_per_min'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN llm_cost_per_min numeric(10, 5);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'llm_cost_total'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN llm_cost_total numeric(10, 5);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'connection_duration'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN connection_duration integer;
  END IF;
END $$;
