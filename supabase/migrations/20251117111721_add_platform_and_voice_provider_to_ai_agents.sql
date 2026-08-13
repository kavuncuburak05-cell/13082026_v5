/*
  # Add platform and voice provider columns to ai_agents table

  1. Changes
    - Add `platform` column to track which AI platform (elevenlabs or vapi)
    - Add `voice_provider` column to track voice provider for VAPI agents (playht, deepgram, etc.)
    - Both columns are text type with default values

  2. Notes
    - `platform` helps distinguish between ElevenLabs and VAPI agents
    - `voice_provider` is only relevant for VAPI agents
    - Default platform is 'elevenlabs' for backward compatibility
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'platform'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN platform text DEFAULT 'elevenlabs';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'voice_provider'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN voice_provider text DEFAULT 'elevenlabs';
  END IF;
END $$;