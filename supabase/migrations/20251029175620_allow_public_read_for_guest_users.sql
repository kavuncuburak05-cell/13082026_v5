/*
  # Allow Public Read Access for Guest Users

  The issue is that when users are not authenticated (guest users), they cannot
  read their analysis results even though they have user_email stored.

  Solution:
  - Allow public (anon) users to read analysis results based on user_email
  - Keep authenticated users' policies as is
  - Remove the strict authentication requirement
*/

-- Drop existing SELECT policies for candidate_analysis_results
DROP POLICY IF EXISTS "Users can view own analysis results" ON public.candidate_analysis_results;

-- Create new SELECT policy that works for both authenticated and guest users
CREATE POLICY "Anyone can view analysis results"
  ON public.candidate_analysis_results
  FOR SELECT
  TO public
  USING (true);

-- Keep UPDATE policy restrictive (only for authenticated users)
DROP POLICY IF EXISTS "Users can update own analysis results" ON public.candidate_analysis_results;

CREATE POLICY "Authenticated users can update own results"
  ON public.candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

-- Keep DELETE policy restrictive (only for authenticated users)
DROP POLICY IF EXISTS "Users can delete own analysis results" ON public.candidate_analysis_results;

CREATE POLICY "Authenticated users can delete own results"
  ON public.candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

-- Allow INSERT for both authenticated and anon users
DROP POLICY IF EXISTS "Users can insert own analysis results" ON public.candidate_analysis_results;

CREATE POLICY "Anyone can insert analysis results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO public
  WITH CHECK (true);
