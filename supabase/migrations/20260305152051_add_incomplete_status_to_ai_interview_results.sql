/*
  # Add incomplete status to ai_interview_results

  1. Changes
    - Drop and recreate the status check constraint to include 'incomplete' as a valid status value
    - This is needed because webhook data from VAPI/n8n may have calls that were not fully completed

  2. Important Notes
    - No data loss - only modifying the check constraint
    - Existing data is unaffected
*/

ALTER TABLE ai_interview_results
  DROP CONSTRAINT IF EXISTS ai_interview_results_status_check;

ALTER TABLE ai_interview_results
  ADD CONSTRAINT ai_interview_results_status_check
  CHECK (status = ANY (ARRAY['completed', 'in_progress', 'scheduled', 'failed', 'incomplete']));
