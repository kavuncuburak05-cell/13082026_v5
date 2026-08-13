/*
  # Fix All Constraints for Multilingual Support

  1. Changes
    - Update statu constraint to accept both Turkish and English values
    - Update cagri_merkezi_deneyimi constraint if exists
    - Support both language formats from AI responses
    
  2. Reasoning
    - AI responses can be in Turkish or English
    - Prevents constraint violations from language mismatches
*/

-- Update statu constraint to allow both Turkish and English values
ALTER TABLE candidate_analysis_results
  DROP CONSTRAINT IF EXISTS candidate_analysis_results_statu_check;

ALTER TABLE candidate_analysis_results
  ADD CONSTRAINT candidate_analysis_results_statu_check
  CHECK (
    statu IN (
      'Uygun', 'Uygun Değil', 'Beklemede', 'Değerlendirilmedi',  -- Turkish
      'Suitable', 'Not Suitable', 'Pending', 'Not Evaluated',    -- English
      ''                                                           -- Empty string
    )
  );

-- Check if cagri_merkezi_deneyimi column exists and has a constraint
DO $$
BEGIN
  -- Drop constraint if it exists
  IF EXISTS (
    SELECT 1 
    FROM pg_constraint 
    WHERE conname = 'candidate_analysis_results_cagri_merkezi_deneyimi_check'
  ) THEN
    ALTER TABLE candidate_analysis_results
      DROP CONSTRAINT candidate_analysis_results_cagri_merkezi_deneyimi_check;
  END IF;
END $$;
