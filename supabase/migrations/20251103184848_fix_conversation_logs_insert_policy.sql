/*
  # Fix conversation_logs INSERT policy

  1. Changes
    - Drop the incorrect "Service role can insert" policy
    - Add proper INSERT policy for authenticated users
    - Allow users to insert conversation logs for their own tenant

  2. Security
    - Users can only insert logs for their own tenant
    - Validates tenant_id matches user's tenant
*/

-- Drop the incorrect policy
DROP POLICY IF EXISTS "Service role can insert conversation logs" ON conversation_logs;

-- Create proper INSERT policy for authenticated users
CREATE POLICY "Users can insert conversation logs for own tenant"
  ON conversation_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id 
      FROM user_profiles 
      WHERE id = auth.uid()
    )
  );
