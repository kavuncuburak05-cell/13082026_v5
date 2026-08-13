/*
  # Relax Analysis Results Constraints

  1. Changes
    - Make `aranan_pozisyon` nullable with default value
    - Make `statu` nullable with default value
    - Update check constraints to be more flexible
    - This allows Flowise webhook to work even if some fields are missing

  2. Reasoning
    - AI analysis might not always provide all fields
    - Better to have partial data than fail completely
    - Default values provide meaningful fallbacks
*/

-- Make aranan_pozisyon nullable with default
ALTER TABLE candidate_analysis_results
  ALTER COLUMN aranan_pozisyon DROP NOT NULL;

ALTER TABLE candidate_analysis_results
  ALTER COLUMN aranan_pozisyon SET DEFAULT 'Belirtilmedi';

-- Make cv_link nullable with default
ALTER TABLE candidate_analysis_results
  ALTER COLUMN cv_link DROP NOT NULL;

ALTER TABLE candidate_analysis_results
  ALTER COLUMN cv_link SET DEFAULT '';

-- Update turnover_olasiligi constraint to allow more values
ALTER TABLE candidate_analysis_results
  DROP CONSTRAINT IF EXISTS candidate_analysis_results_turnover_olasiligi_check;

ALTER TABLE candidate_analysis_results
  ADD CONSTRAINT candidate_analysis_results_turnover_olasiligi_check
  CHECK (turnover_olasiligi IN ('Düşük', 'Orta', 'Yüksek', 'Bilinmiyor', ''));

-- Update statu constraint to allow more values
ALTER TABLE candidate_analysis_results
  DROP CONSTRAINT IF EXISTS candidate_analysis_results_statu_check;

ALTER TABLE candidate_analysis_results
  ADD CONSTRAINT candidate_analysis_results_statu_check
  CHECK (statu IN ('Uygun', 'Uygun Değil', 'Beklemede', 'Değerlendirilmedi', ''));

-- Add default value for statu
ALTER TABLE candidate_analysis_results
  ALTER COLUMN statu SET DEFAULT 'Beklemede';

-- Add default value for etiket
ALTER TABLE candidate_analysis_results
  ALTER COLUMN etiket SET DEFAULT 'Değerlendirilmedi';

-- Add default value for puan
ALTER TABLE candidate_analysis_results
  ALTER COLUMN puan SET DEFAULT 0;

-- Add default value for aday_yorumu
ALTER TABLE candidate_analysis_results
  ALTER COLUMN aday_yorumu SET DEFAULT '';

-- Add default value for turnover_olasiligi
ALTER TABLE candidate_analysis_results
  ALTER COLUMN turnover_olasiligi SET DEFAULT 'Bilinmiyor';
