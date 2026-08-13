/*
  # Add SELECT Policy for AI Agents Table

  1. Security
    - Add missing SELECT policy for ai_agents table
    - Allow authenticated users to view agents in their own tenant
    - Allow superadmins to view all agents

  2. Changes
    - Create SELECT policy for tenant-based access
    - Users can only see agents within their tenant
    - Superadmins can see all agents across all tenants
*/

-- Add SELECT policy for ai_agents table
CREATE POLICY "Users can view agents in their tenant"
  ON ai_agents FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'superadmin'
    )
  );
