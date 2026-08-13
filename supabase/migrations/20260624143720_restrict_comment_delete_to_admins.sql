-- Restrict comment deletion to admin/superadmin only
-- Drop existing delete policy if exists
DO $$ BEGIN
  DROP POLICY IF EXISTS "delete_session_comments" ON session_comments;
  DROP POLICY IF EXISTS "Users can delete own comments" ON session_comments;
  DROP POLICY IF EXISTS "delete_own_session_comments" ON session_comments;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Create new policy: only admin/superadmin can delete comments
CREATE POLICY "admin_delete_session_comments" ON session_comments
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'superadmin')
      AND user_profiles.tenant_id = session_comments.tenant_id
    )
  );
