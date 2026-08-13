/*
  # Fix Turnover Constraint for Multilingual Support

  1. Changes
    - Update turnover_olasiligi constraint to accept both Turkish and English values
    - Add English values: 'Low', 'Medium', 'High', 'Unknown'
    - Keep Turkish values: 'Düşük', 'Orta', 'Yüksek', 'Bilinmiyor'
    
  2. Reasoning
    - Flowise AI might return values in English or Turkish
    - Better to support both languages to prevent constraint violations
*/

-- Update turnover_olasiligi constraint to allow both Turkish and English values
ALTER TABLE candidate_analysis_results
  DROP CONSTRAINT IF EXISTS candidate_analysis_results_turnover_olasiligi_check;

ALTER TABLE candidate_analysis_results
  ADD CONSTRAINT candidate_analysis_results_turnover_olasiligi_check
  CHECK (
    turnover_olasiligi IN (
      'Düşük', 'Orta', 'Yüksek', 'Bilinmiyor',  -- Turkish
      'Low', 'Medium', 'High', 'Unknown',        -- English
      ''                                          -- Empty string
    )
  );
