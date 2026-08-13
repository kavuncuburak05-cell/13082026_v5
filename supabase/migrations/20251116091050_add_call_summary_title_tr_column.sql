/*
  # Add Turkish translation column for call summary title

  1. Changes
    - Add `call_summary_title_tr` column to `conversation_logs` table
    - Column will store Turkish translation of call summary titles

  2. Notes
    - This allows automatic translation of conversation titles for Turkish users
*/

ALTER TABLE conversation_logs 
ADD COLUMN IF NOT EXISTS call_summary_title_tr TEXT;
