/*
  # Fix Security and Performance Issues

  1. Add Missing Indexes
    - Add index on `candidates.portal_id` for foreign key performance
    - Add index on `scraper_logs.portal_id` for foreign key performance

  2. Fix Auth RLS Initialization Performance
    - Update `Admins can delete users` policy to use (select auth.uid())
    - Update `Admins can update other users profiles` policy to use (select auth.uid())

  3. Remove Unused Indexes
    - Drop `idx_user_profiles_role` (unused)
    - Drop `idx_candidate_analysis_user_id` (unused)
    - Drop `idx_candidate_analysis_statu` (unused)

  4. Fix Multiple Permissive Policies
    - Make admin update policy restrictive instead of permissive

  5. Fix Function Search Path
    - Set search_path for `update_candidate_analysis_updated_at` function
*/

-- 1. Add missing indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_candidates_portal_id ON candidates(portal_id);
CREATE INDEX IF NOT EXISTS idx_scraper_logs_portal_id ON scraper_logs(portal_id);

-- 2. Fix Auth RLS initialization performance
DROP POLICY IF EXISTS "Admins can delete users" ON user_profiles;
CREATE POLICY "Admins can delete users"
  ON user_profiles
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = (select auth.uid())
      AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update other users profiles" ON user_profiles;
CREATE POLICY "Admins can update other users profiles"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = (select auth.uid())
      AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = (select auth.uid())
      AND role = 'admin'
    )
  );

-- 3. Remove unused indexes
DROP INDEX IF EXISTS idx_user_profiles_role;
DROP INDEX IF EXISTS idx_candidate_analysis_user_id;
DROP INDEX IF EXISTS idx_candidate_analysis_statu;

-- 4. Fix multiple permissive policies - make admin policy restrictive
DROP POLICY IF EXISTS "Admins can update other users profiles" ON user_profiles;
CREATE POLICY "Admins can update other users profiles"
  ON user_profiles
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = (select auth.uid())
      AND role = 'admin'
    )
  );

-- 5. Fix function search path mutability
CREATE OR REPLACE FUNCTION update_candidate_analysis_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;