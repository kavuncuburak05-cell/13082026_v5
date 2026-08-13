/*
  # Restrict DELETE permission to admin and superadmin only

  1. Changes
    - Drop the current DELETE policy that allows all users
    - Restore admin and superadmin-only DELETE policy
    - Keep UPDATE policy for all users (tenant-scoped)

  2. Security
    - Only admin and superadmin roles can delete conversation logs
    - Admins can only delete logs from their own tenant
    - Superadmins can delete logs from any tenant
    - Regular users can still view and update but NOT delete

  3. Notes
    - This prevents accidental deletion by regular users
    - Maintains data integrity and audit trail
*/

-- Drop the permissive delete policy
DROP POLICY IF EXISTS "Users can delete own tenant conversation logs" ON conversation_logs;

-- Restore admin and superadmin-only DELETE policy
CREATE POLICY "Only admins can delete conversation logs"
  ON conversation_logs
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() 
      AND role IN ('admin', 'superadmin')
      AND (role = 'superadmin' OR tenant_id = conversation_logs.tenant_id)
    )
  );