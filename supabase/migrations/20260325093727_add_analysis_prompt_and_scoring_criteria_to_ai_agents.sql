/*
  # Add analysis prompt and scoring criteria to ai_agents

  1. Modified Tables
    - `ai_agents`
      - `analysis_prompt` (text) - Custom system prompt for AI analysis, allows admins to override the default prompt
      - `scoring_criteria` (jsonb) - Structured quality scoring criteria with name, description, max_score per criterion

  2. Important Notes
    - analysis_prompt defaults to empty string (when empty, the system uses the default built-in prompt)
    - scoring_criteria defaults to empty JSON array (when empty, falls back to plain text task_properties)
    - These fields give admins granular control over how AI analyzes roleplay sessions
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'analysis_prompt'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN analysis_prompt text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'scoring_criteria'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN scoring_criteria jsonb DEFAULT '[]'::jsonb;
  END IF;
END $$;