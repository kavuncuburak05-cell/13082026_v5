/*
  # Add analysis_channel column to ai_agents

  1. Modified Tables
    - `ai_agents`
      - `analysis_channel` (text, default 'user') - Determines which speaker's messages to analyze: 'user' (the caller) or 'assistant' (the AI agent)

  2. Notes
    - When set to 'user', the AI quality analysis will evaluate the user's (caller's) messages
    - When set to 'assistant', the AI quality analysis will evaluate the AI assistant's messages
    - Default is 'user' for backward compatibility
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'analysis_channel'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN analysis_channel text DEFAULT 'user' NOT NULL;
  END IF;
END $$;