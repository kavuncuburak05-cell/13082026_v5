/*
  # Allow Public Access to Analysis Results
  
  1. Changes
    - Remove restrictive RLS policies on candidate_analysis_results
    - Add policy allowing all authenticated users to view all analysis results
    - Add policy allowing service role to insert results (for webhook)
    
  2. Security
    - All authenticated users can view all analysis results
    - Only service role can insert (webhook access)
    - Results are still protected from anonymous access
*/

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can insert own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Admins can view all analysis results" ON candidate_analysis_results;

-- Allow all authenticated users to view all analysis results
CREATE POLICY "Authenticated users can view all analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow service role to insert (for webhook with user_id = null)
CREATE POLICY "Service role can insert analysis results"
  ON candidate_analysis_results
  FOR INSERT
  TO service_role
  WITH CHECK (true);
