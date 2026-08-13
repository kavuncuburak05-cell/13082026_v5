/*
  # Add kariyer_net and secretcv source types

  1. Changes
    - Update source_type check constraint to include 'kariyer_net' and 'secretcv'
    - Allows sessions to be created from Kariyer.Net and SecretCV platforms
    
  2. Security
    - No RLS changes needed - existing policies remain
*/

-- Drop the existing constraint
ALTER TABLE analysis_sessions 
DROP CONSTRAINT IF EXISTS analysis_sessions_source_type_check;

-- Add new constraint with updated values
ALTER TABLE analysis_sessions
ADD CONSTRAINT analysis_sessions_source_type_check 
CHECK (source_type IN ('excel', 'pdf', 'whatsapp', 'manual', 'kariyer_net', 'secretcv'));
