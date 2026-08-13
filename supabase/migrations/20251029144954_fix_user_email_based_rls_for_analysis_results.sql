/*
  # Fix User Email-Based RLS for Analysis Results
  
  1. Changes
    - Users can only see their own analysis results (matched by user_id OR user_email)
    - Admins can see all results in their tenant
    - This ensures Flowise users only see results matching their email
    
  2. Security
    - Regular users: user_id = auth.uid() OR user_email matches their profile email
    - Admins: All results in their tenant
*/

-- Drop the overly permissive tenant-based SELECT policy
DROP POLICY IF EXISTS "Users can view tenant analysis results" ON candidate_analysis_results;

-- Drop the old user-based policy
DROP POLICY IF EXISTS "Users can view analysis results" ON candidate_analysis_results;

-- Create new secure policy: users see only their own data (by user_id OR email)
CREATE POLICY "Users can view own analysis results"
  ON candidate_analysis_results FOR SELECT
  TO authenticated
  USING (
    -- Match by user_id
    user_id = auth.uid()
    OR
    -- Match by email (for Flowise results)
    user_email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
    OR
    -- Admins can see all in their tenant
    (
      EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_profiles.id = auth.uid() 
        AND user_profiles.role = 'admin'
        AND user_profiles.tenant_id = candidate_analysis_results.tenant_id
      )
    )
  );
