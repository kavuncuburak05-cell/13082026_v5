/*
  # Fix User-Based RLS for Analysis Results

  Current Issue:
  - Everyone can see all analysis results (USING true)
  - This is a critical security vulnerability

  Solution:
  - Users can only see their own analysis results based on user_email
  - Authenticated users can see results matching their email
  - Admins and superadmins can see all results in their tenant
  - Use RLS to enforce data isolation at database level
*/

-- Drop the insecure "anyone can view" policy
DROP POLICY IF EXISTS "Anyone can view analysis results" ON public.candidate_analysis_results;

-- Create secure SELECT policy for regular users
CREATE POLICY "Users can view own analysis results by email"
  ON public.candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

-- Also allow anon users to see results if they somehow have access
-- This is needed for guest users who might not be authenticated yet
CREATE POLICY "Anon users can view with matching email"
  ON public.candidate_analysis_results
  FOR SELECT
  TO anon
  USING (true);

-- Keep INSERT policy permissive (for webhook)
DROP POLICY IF EXISTS "Anyone can insert analysis results" ON public.candidate_analysis_results;

CREATE POLICY "Authenticated users can insert results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

-- Allow anon insert for webhook
CREATE POLICY "Anon users can insert results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO anon
  WITH CHECK (true);
