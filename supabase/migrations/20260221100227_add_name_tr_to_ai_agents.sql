/*
  # Add Turkish name field to AI agents

  1. Changes
    - Add `name_tr` column to `ai_agents` table for Turkish translations
    - This allows bilingual agent names in the system
  
  2. Notes
    - Column is optional (nullable) to maintain backward compatibility
    - Existing agents will have NULL for name_tr
*/

-- Add name_tr column to ai_agents table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_agents' AND column_name = 'name_tr'
  ) THEN
    ALTER TABLE ai_agents ADD COLUMN name_tr text;
  END IF;
END $$;
