/*
  # Add admin delete policies for roleplay sessions and feedback notes

  1. Security Changes
    - Add DELETE policy on `roleplay_sessions` for admin/superadmin users within their tenant
    - Add DELETE policy on `roleplay_feedback_notes` for admin/superadmin users within their tenant

  2. Notes
    - Allows admin/superadmin to clean up session data and feedback within their own tenant
*/

CREATE POLICY "Admins can delete tenant sessions"
  ON roleplay_sessions
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete tenant feedback notes"
  ON roleplay_feedback_notes
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role IN ('admin', 'superadmin')
    )
  );
