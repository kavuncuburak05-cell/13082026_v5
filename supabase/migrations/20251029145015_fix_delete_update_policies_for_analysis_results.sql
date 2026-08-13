/*
  # Fix DELETE and UPDATE Policies for Analysis Results
  
  1. Changes
    - Users can only delete/update their own analysis results (by user_id OR user_email)
    - Admins can delete/update all results in their tenant
    
  2. Security
    - Consistent with SELECT policy
    - Email-based matching for Flowise integration
*/

-- Drop old DELETE policies
DROP POLICY IF EXISTS "Users can delete analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete tenant analysis results" ON candidate_analysis_results;

-- Create new DELETE policy
CREATE POLICY "Users can delete own analysis results"
  ON candidate_analysis_results FOR DELETE
  TO authenticated
  USING (
    -- Match by user_id
    user_id = auth.uid()
    OR
    -- Match by email
    user_email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
    OR
    -- Admins can delete all in their tenant
    (
      EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_profiles.id = auth.uid() 
        AND user_profiles.role = 'admin'
        AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
      )
    )
  );

-- Drop old UPDATE policy
DROP POLICY IF EXISTS "Users can update own analysis results" ON candidate_analysis_results;

-- Create new UPDATE policy
CREATE POLICY "Users can update own analysis results"
  ON candidate_analysis_results FOR UPDATE
  TO authenticated
  USING (
    -- Match by user_id
    user_id = auth.uid()
    OR
    -- Match by email
    user_email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
    OR
    -- Admins can update all in their tenant
    (
      EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_profiles.id = auth.uid() 
        AND user_profiles.role = 'admin'
        AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
      )
    )
  )
  WITH CHECK (
    -- Same conditions for updates
    user_id = auth.uid()
    OR
    user_email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
    OR
    (
      EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_profiles.id = auth.uid() 
        AND user_profiles.role = 'admin'
        AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
      )
    )
  );
