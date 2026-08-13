/*
  # Fix conversation_logs DELETE and UPDATE policies

  1. Changes
    - Drop the restrictive admin-only DELETE policy
    - Add DELETE policy for all authenticated users (tenant-scoped)
    - Add UPDATE policy for all authenticated users (tenant-scoped)

  2. Security
    - Users can only delete/update logs from their own tenant
    - Validates tenant_id matches user's tenant
    - Maintains data isolation between tenants

  3. Notes
    - This allows regular users to manage their conversation logs
    - Superadmins can still access all tenants
    - Admin role can manage their own tenant
*/

-- Drop the restrictive admin-only policy
DROP POLICY IF EXISTS "Admins can delete own tenant conversation logs" ON conversation_logs;

-- Create DELETE policy for all authenticated users (tenant-scoped)
CREATE POLICY "Users can delete own tenant conversation logs"
  ON conversation_logs
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'superadmin'
    )
  );

-- Create UPDATE policy for all authenticated users (tenant-scoped)
CREATE POLICY "Users can update own tenant conversation logs"
  ON conversation_logs
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'superadmin'
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'superadmin'
    )
  );