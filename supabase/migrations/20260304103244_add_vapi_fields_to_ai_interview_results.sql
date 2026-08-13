/*
  # Add VAPI Fields to AI Interview Results

  1. Changes
    - Add call_id to store VAPI call identifier
    - Add recording_url to store audio recording
    - Add notes to store interview notes
    - Add role_name to store position name
    - Add call_status to store call status (answered, incomplete, etc)
    - Add crm_comfort to store CRM experience level
    - Add language_ok to store language proficiency
    - Add call_outcome to store call outcome
    - Add high_volume_ok to store high volume work capability
    - Add interview_type to store interview type
    - Add candidate_full_name to store full name
    - Add candidate_phone_e164 to store phone number
    - Add remote_environment_ok to store remote work capability
    - Add call_center_experience to store call center experience
    - Add call_direction_experience to store call direction experience
    - Add source to differentiate between 'n8n' and 'vapi'

  2. Security
    - Existing RLS policies apply
*/

-- Add new columns for VAPI data
ALTER TABLE ai_interview_results 
  ADD COLUMN IF NOT EXISTS call_id text,
  ADD COLUMN IF NOT EXISTS recording_url text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS role_name text,
  ADD COLUMN IF NOT EXISTS call_status text,
  ADD COLUMN IF NOT EXISTS crm_comfort text,
  ADD COLUMN IF NOT EXISTS language_ok text,
  ADD COLUMN IF NOT EXISTS call_outcome text,
  ADD COLUMN IF NOT EXISTS high_volume_ok text,
  ADD COLUMN IF NOT EXISTS interview_type text,
  ADD COLUMN IF NOT EXISTS candidate_full_name text,
  ADD COLUMN IF NOT EXISTS candidate_phone_e164 text,
  ADD COLUMN IF NOT EXISTS remote_environment_ok text,
  ADD COLUMN IF NOT EXISTS call_center_experience text,
  ADD COLUMN IF NOT EXISTS call_direction_experience text,
  ADD COLUMN IF NOT EXISTS source text DEFAULT 'n8n' CHECK (source IN ('n8n', 'vapi'));

-- Add index for call_id
CREATE INDEX IF NOT EXISTS idx_ai_interview_results_call_id ON ai_interview_results(call_id);
CREATE INDEX IF NOT EXISTS idx_ai_interview_results_source ON ai_interview_results(source);
