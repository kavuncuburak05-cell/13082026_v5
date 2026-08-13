/*
  # Add tenant_id to candidate_analysis_results

  1. Changes
    - Add tenant_id column to candidate_analysis_results table
    - Create foreign key relationship with tenants table
    - Update RLS policies to include tenant isolation
    - Add index for tenant_id queries

  2. Security
    - Users can only see analysis results from their own tenant
    - Admins can see all results in their tenant
*/

-- Add tenant_id column
ALTER TABLE candidate_analysis_results 
ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE;

-- Create index for tenant queries
CREATE INDEX IF NOT EXISTS idx_candidate_analysis_results_tenant_id 
ON candidate_analysis_results(tenant_id);

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can insert own analysis results" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Users can delete own analysis results" ON candidate_analysis_results;

-- Create new tenant-aware policies
CREATE POLICY "Users can view tenant analysis results"
  ON candidate_analysis_results FOR SELECT
  TO authenticated
  USING (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "System can insert analysis results"
  ON candidate_analysis_results FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can delete tenant analysis results"
  ON candidate_analysis_results FOR DELETE
  TO authenticated
  USING (
    tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );
