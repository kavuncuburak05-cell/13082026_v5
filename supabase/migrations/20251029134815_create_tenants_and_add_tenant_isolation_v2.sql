/*
  # Create Tenants Table and Add Tenant Isolation (v2)

  1. New Tables
    - `tenants`
      - `id` (uuid, primary key)
      - `tenant_code` (text, unique) - Unique code for each tenant/brand
      - `tenant_name` (text) - Display name for the tenant
      - `is_active` (boolean) - Whether tenant is active
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
  
  2. Changes to user_profiles
    - Add `tenant_id` (uuid, foreign key to tenants)
    - All existing users will be assigned to 'sainovasyon' tenant
  
  3. Security
    - Enable RLS on tenants table
    - Add policies for tenant isolation
    - Only admins can manage tenants
    - Users can only see data from their own tenant
  
  4. Notes
    - Creates default 'sainovasyon' tenant
    - All existing users migrated to sainovasyon tenant
    - Orphaned analysis results handled properly
    - Tenant code is required for login/signup
*/

-- Create tenants table
CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_code text UNIQUE NOT NULL,
  tenant_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS on tenants
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;

-- Create default sainovasyon tenant
INSERT INTO tenants (tenant_code, tenant_name, is_active)
VALUES ('sainovasyon', 'Sai Novasyon', true)
ON CONFLICT (tenant_code) DO NOTHING;

-- Add tenant_id to user_profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN tenant_id uuid REFERENCES tenants(id);
  END IF;
END $$;

-- Migrate all existing users to sainovasyon tenant
UPDATE user_profiles
SET tenant_id = (SELECT id FROM tenants WHERE tenant_code = 'sainovasyon')
WHERE tenant_id IS NULL;

-- Make tenant_id NOT NULL after migration
ALTER TABLE user_profiles ALTER COLUMN tenant_id SET NOT NULL;

-- Add index for tenant_id lookups
CREATE INDEX IF NOT EXISTS idx_user_profiles_tenant_id ON user_profiles(tenant_id);

-- RLS Policies for tenants table

-- Admins can view all tenants
DROP POLICY IF EXISTS "Admins can view all tenants" ON tenants;
CREATE POLICY "Admins can view all tenants"
  ON tenants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Admins can insert tenants
DROP POLICY IF EXISTS "Admins can insert tenants" ON tenants;
CREATE POLICY "Admins can insert tenants"
  ON tenants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Admins can update tenants
DROP POLICY IF EXISTS "Admins can update tenants" ON tenants;
CREATE POLICY "Admins can update tenants"
  ON tenants
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Admins can delete tenants
DROP POLICY IF EXISTS "Admins can delete tenants" ON tenants;
CREATE POLICY "Admins can delete tenants"
  ON tenants
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Update user_profiles RLS policies to include tenant isolation

-- Drop existing SELECT policy and recreate with tenant isolation
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;

CREATE POLICY "Users can view own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
  );

-- Admins can view all profiles in their tenant
DROP POLICY IF EXISTS "Admins can view all profiles in their tenant" ON user_profiles;
CREATE POLICY "Admins can view all profiles in their tenant"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up
      WHERE up.id = auth.uid()
      AND up.role = 'admin'
      AND up.tenant_id = user_profiles.tenant_id
    )
  );

-- Update the UPDATE policy to include tenant check
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;

CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Add tenant_id to candidate_analysis_results
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'candidate_analysis_results' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE candidate_analysis_results ADD COLUMN tenant_id uuid REFERENCES tenants(id);
  END IF;
END $$;

-- First, delete orphaned analysis results (those without a user_id)
DELETE FROM candidate_analysis_results WHERE user_id IS NULL;

-- Migrate existing analysis results to users' tenants
UPDATE candidate_analysis_results car
SET tenant_id = (
  SELECT tenant_id FROM user_profiles WHERE id = car.user_id
)
WHERE tenant_id IS NULL AND user_id IS NOT NULL;

-- Make tenant_id NOT NULL after migration
ALTER TABLE candidate_analysis_results ALTER COLUMN tenant_id SET NOT NULL;

-- Add index for tenant_id lookups
CREATE INDEX IF NOT EXISTS idx_candidate_analysis_results_tenant_id ON candidate_analysis_results(tenant_id);

-- Update RLS policies for candidate_analysis_results
DROP POLICY IF EXISTS "Users can view own analysis results" ON candidate_analysis_results;

CREATE POLICY "Users can view own analysis results"
  ON candidate_analysis_results
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    AND tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own analysis results" ON candidate_analysis_results;

CREATE POLICY "Users can insert own analysis results"
  ON candidate_analysis_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own analysis results" ON candidate_analysis_results;

CREATE POLICY "Users can update own analysis results"
  ON candidate_analysis_results
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own analysis results" ON candidate_analysis_results;

CREATE POLICY "Users can delete own analysis results"
  ON candidate_analysis_results
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND tenant_id = (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Create function to automatically set tenant_id on insert
CREATE OR REPLACE FUNCTION set_tenant_id()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tenant_id IS NULL THEN
    NEW.tenant_id := (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger for candidate_analysis_results
DROP TRIGGER IF EXISTS set_analysis_tenant_id ON candidate_analysis_results;

CREATE TRIGGER set_analysis_tenant_id
  BEFORE INSERT ON candidate_analysis_results
  FOR EACH ROW
  EXECUTE FUNCTION set_tenant_id();