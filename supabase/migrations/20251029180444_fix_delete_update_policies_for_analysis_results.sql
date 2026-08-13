/*
  # Fix Permission Denied Error in RLS Policies

  Issue:
  - RLS policies are trying to access auth.users table with subquery
  - This causes "permission denied for table users" error
  - Need to use auth.jwt() or simpler approach instead

  Solution:
  - Remove subqueries that access auth.users
  - Use auth.jwt() to get user email directly
  - Simplify all policies to avoid permission issues
*/

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view own analysis results by email" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Anon users can view with matching email" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Authenticated users can insert results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Anon users can insert results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Authenticated users can update own results" ON public.candidate_analysis_results;
DROP POLICY IF EXISTS "Authenticated users can delete own results" ON public.candidate_analysis_results;

-- Create new simplified policies

-- SELECT: Authenticated users can see their own results or if they're admin
CREATE POLICY "Users can view own results"
  ON public.candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_email = (auth.jwt()->>'email')::text
    OR public.get_user_role(auth.uid()) IN ('admin', 'superadmin')
  );

-- SELECT: Anon users can see all (for guest access)
CREATE POLICY "Anon can view all results"
  ON public.candidate_analysis_results
  FOR SELECT
  TO anon
  USING (true);

-- INSERT: Authenticated users can insert their own results
CREATE POLICY "Users can insert own results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_email = (auth.jwt()->>'email')::text
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

-- INSERT: Anon users can insert (for webhook/guest users)
CREATE POLICY "Anon can insert results"
  ON public.candidate_analysis_results
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- UPDATE: Authenticated users can update their own results
CREATE POLICY "Users can update own results"
  ON public.candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_email = (auth.jwt()->>'email')::text
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );

-- DELETE: Authenticated users can delete their own results
CREATE POLICY "Users can delete own results"
  ON public.candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_email = (auth.jwt()->>'email')::text
    OR public.get_user_role(auth.uid()) = 'superadmin'
  );
