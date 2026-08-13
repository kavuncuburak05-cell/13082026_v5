/*
  # Fix AI Interview Results RLS Select Policy

  1. Changes
    - Drop the complex SELECT policy that causes RLS errors
    - Create a simpler policy that works reliably
    - Allow users to see results based on tenant_id and user_email match
    - Allow admins and superadmins to see all results in their tenant

  2. Security
    - Maintains tenant isolation
    - Users can only see their own results or all results if admin
    - No recursive auth.users lookups that cause errors
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view own interview results" ON ai_interview_results;

-- Create a simpler, more reliable policy
CREATE POLICY "Users can view interview results"
  ON ai_interview_results
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = ai_interview_results.tenant_id
      AND (
        -- Admin/Superadmin can see all results in their tenant
        user_profiles.role IN ('admin', 'superadmin')
        OR
        -- Regular users can only see their own results
        user_profiles.email = ai_interview_results.user_email
      )
    )
  );
