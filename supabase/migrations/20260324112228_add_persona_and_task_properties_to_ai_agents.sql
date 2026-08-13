/*
  # Add Persona and Task Properties to AI Agents

  1. Modified Tables
    - `ai_agents`
      - `persona` (text) - Description of the AI agent's persona/character for roleplay
      - `task_properties` (text) - Task-specific properties and requirements for roleplay sessions

  2. Notes
    - These fields are used in roleplay scenarios configuration
    - Displayed to users before and during roleplay sessions
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'persona'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN persona text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'task_properties'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN task_properties text DEFAULT '';
  END IF;
END $$;