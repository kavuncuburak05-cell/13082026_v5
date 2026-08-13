/*
  # Create Candidate Analysis Results Table

  1. New Tables
    - `candidate_analysis_results`
      - `id` (uuid, primary key) - Unique identifier for each analysis
      - `user_id` (uuid) - Reference to the user who owns this analysis
      - `cv_link` (text) - URL to the candidate's CV
      - `aranan_pozisyon` (text) - Position being searched for
      - `etiket` (text) - Analysis tag/label explaining the result
      - `puan` (integer) - Candidate score (0-10)
      - `aday_yorumu` (text) - Detailed candidate evaluation commentary
      - `turnover_olasiligi` (text) - Turnover probability (Düşük/Orta/Yüksek)
      - `cagri_merkezi_deneyimi` (text) - Call center experience information
      - `statu` (text) - Status (Uygun/Uygun Değil)
      - `created_at` (timestamptz) - When the analysis was created
      - `updated_at` (timestamptz) - Last update timestamp

  2. Security
    - Enable RLS on `candidate_analysis_results` table
    - Add policy for users to view their own analysis results
    - Add policy for users to insert their own analysis results
    - Add policy for admins to view all analysis results
    
  3. Indexes
    - Index on user_id for fast user-specific queries
    - Index on created_at for time-based sorting
    - Index on statu for filtering by status
*/

CREATE TABLE IF NOT EXISTS candidate_analysis_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  cv_link text NOT NULL,
  aranan_pozisyon text NOT NULL,
  etiket text,
  puan integer CHECK (puan >= 0 AND puan <= 10),
  aday_yorumu text,
  turnover_olasiligi text CHECK (turnover_olasiligi IN ('Düşük', 'Orta', 'Yüksek', '')),
  cagri_merkezi_deneyimi text DEFAULT '',
  statu text CHECK (statu IN ('Uygun', 'Uygun Değil')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE candidate_analysis_results ENABLE ROW LEVEL SECURITY;

-- Users can view their own analysis results
CREATE POLICY "Users can view own analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own analysis results
CREATE POLICY "Users can insert own analysis results"
  ON candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Admins can view all analysis results
CREATE POLICY "Admins can view all analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_candidate_analysis_user_id 
  ON candidate_analysis_results(user_id);

CREATE INDEX IF NOT EXISTS idx_candidate_analysis_created_at 
  ON candidate_analysis_results(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_candidate_analysis_statu 
  ON candidate_analysis_results(statu);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_candidate_analysis_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_candidate_analysis_updated_at_trigger
  BEFORE UPDATE ON candidate_analysis_results
  FOR EACH ROW
  EXECUTE FUNCTION update_candidate_analysis_updated_at();