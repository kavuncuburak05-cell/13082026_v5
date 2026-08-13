/*
  # Add "Arandı" (Called) Label to Candidate Labels

  1. Changes
    - Update label constraint to include 'arandi' (Called/Contacted) option
    - Update documentation comment

  2. Purpose
    - Allow users to mark candidates as "Called" or "Contacted"
    - Extends the recruitment pipeline tracking

  3. Security
    - Existing RLS policies cover this update
*/

-- Drop the existing constraint
ALTER TABLE candidate_analysis_results
DROP CONSTRAINT IF EXISTS candidate_analysis_results_label_check;

-- Add new constraint with 'arandi' included
ALTER TABLE candidate_analysis_results
ADD CONSTRAINT candidate_analysis_results_label_check
CHECK (label IN ('mulakat_olumlu', 'mulakat_olumsuz', 'onboarding', 'randevu', 'arandi'));

-- Update comment for documentation
COMMENT ON COLUMN candidate_analysis_results.label IS 'Candidate status label: mulakat_olumlu (positive interview), mulakat_olumsuz (negative interview), onboarding, randevu (appointment), arandi (called/contacted)';
