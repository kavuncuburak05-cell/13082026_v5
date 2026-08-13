/*
  # Add Delete Policy for Analysis Results
  
  1. Changes
    - Add policy for users to delete their own analysis results
    - Add policy for admins to delete any analysis results
    
  2. Security
    - Users can only delete their own results
    - Admins can delete any results
*/

-- Users can delete their own analysis results
CREATE POLICY "Users can delete own analysis results"
  ON candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins can delete any analysis results
CREATE POLICY "Admins can delete all analysis results"
  ON candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );
