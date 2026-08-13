/*
  # Add Transcript to Conversation Logs

  1. Changes
    - Add `transcript` column to `conversation_logs` table to store full conversation transcripts
    - Column is nullable as older conversations may not have transcripts
  
  2. Notes
    - Transcripts can be lengthy, so using TEXT type for unlimited length
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'transcript'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN transcript TEXT;
  END IF;
END $$;
