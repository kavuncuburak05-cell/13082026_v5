/*
  # Add Candidate Labels to Analysis Results

  1. Changes
    - Add `label` column to `candidate_analysis_results` table
    - Label can be: 'mulakat_olumlu', 'mulakat_olumsuz', 'onboarding', 'randevu', or NULL (unlabeled)
    - Add index for fast label filtering
    - Add updated_at column to track label changes

  2. Purpose
    - Allow users to tag/label candidates after analysis
    - Track candidate status through the recruitment pipeline
    - Enable analytics and filtering by label

  3. Security
    - Existing RLS policies cover label updates (users can update their own tenant's data)
*/

-- Add label column with enum-like constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'candidate_analysis_results' AND column_name = 'label'
  ) THEN
    ALTER TABLE candidate_analysis_results
    ADD COLUMN label text CHECK (label IN ('mulakat_olumlu', 'mulakat_olumsuz', 'onboarding', 'randevu'));
  END IF;
END $$;

-- Add comment for documentation
COMMENT ON COLUMN candidate_analysis_results.label IS 'Candidate status label: mulakat_olumlu (positive interview), mulakat_olumsuz (negative interview), onboarding, randevu (appointment)';

-- Add updated_at column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'candidate_analysis_results' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE candidate_analysis_results
    ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Add index for fast label filtering and analytics
CREATE INDEX IF NOT EXISTS idx_candidate_analysis_results_label
ON candidate_analysis_results(label)
WHERE label IS NOT NULL;

-- Add composite index for tenant + label analytics
CREATE INDEX IF NOT EXISTS idx_candidate_analysis_results_tenant_label
ON candidate_analysis_results(tenant_id, label)
WHERE label IS NOT NULL;

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_candidate_analysis_results_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_candidate_analysis_results_timestamp ON candidate_analysis_results;
CREATE TRIGGER update_candidate_analysis_results_timestamp
  BEFORE UPDATE ON candidate_analysis_results
  FOR EACH ROW
  EXECUTE FUNCTION update_candidate_analysis_results_updated_at();
