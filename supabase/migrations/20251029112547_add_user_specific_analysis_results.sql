/*
  # Add User-Specific Analysis Results
  
  1. Changes
    - Drop public access policy
    - Add policy for users to view only their own analysis results
    - Add policy for users to insert their own analysis results
    - Add policy for admins to view all results
    - Add policy for service role to insert with any user_id
    - Keep service role insert capability for webhook
    
  2. Security
    - Users can only view their own analysis results
    - Admins can view all results
    - Service role (webhook) can insert results
    - Each user's data is isolated
*/

-- Drop existing public access policy
DROP POLICY IF EXISTS "Authenticated users can view all analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Service role can insert analysis results" ON candidate_analysis_results;

-- Users can view only their own analysis results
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

-- Service role can insert analysis results (for webhook)
CREATE POLICY "Service role can insert analysis results"
  ON candidate_analysis_results
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Create function to get current authenticated user or return null
CREATE OR REPLACE FUNCTION get_current_user_id()
RETURNS uuid AS $$
BEGIN
  RETURN auth.uid();
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
