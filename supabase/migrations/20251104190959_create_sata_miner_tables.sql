/*
  # Sata Miner - Data Mining Platform Tables

  ## Purpose
  Create database tables for Sata Miner product - a data mining and analysis platform
  completely independent from Sanalyzer tables.

  ## New Tables
  
  ### `mining_projects`
  - `id` (uuid, primary key) - Unique project identifier
  - `user_id` (uuid, foreign key) - Owner of the project
  - `tenant_id` (uuid, foreign key) - Tenant isolation
  - `project_name` (text) - Name of the mining project
  - `description` (text) - Project description
  - `data_source` (text) - Source of data (file, api, database, etc.)
  - `status` (text) - Project status (draft, active, completed, archived)
  - `created_at` (timestamptz) - Creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### `mining_datasets`
  - `id` (uuid, primary key) - Unique dataset identifier
  - `project_id` (uuid, foreign key) - Associated project
  - `user_id` (uuid, foreign key) - Owner
  - `tenant_id` (uuid, foreign key) - Tenant isolation
  - `dataset_name` (text) - Name of the dataset
  - `file_url` (text) - URL to uploaded file
  - `row_count` (integer) - Number of rows
  - `column_count` (integer) - Number of columns
  - `file_size` (bigint) - File size in bytes
  - `metadata` (jsonb) - Column names, types, etc.
  - `created_at` (timestamptz) - Upload timestamp

  ### `mining_results`
  - `id` (uuid, primary key) - Unique result identifier
  - `project_id` (uuid, foreign key) - Associated project
  - `user_id` (uuid, foreign key) - Owner
  - `tenant_id` (uuid, foreign key) - Tenant isolation
  - `analysis_type` (text) - Type of analysis (clustering, classification, regression, etc.)
  - `results` (jsonb) - Analysis results
  - `visualizations` (jsonb) - Chart data and configurations
  - `metrics` (jsonb) - Performance metrics
  - `created_at` (timestamptz) - Analysis timestamp

  ## Security
  - Enable RLS on all tables
  - Users can only access their own data
  - Tenant isolation enforced
  - Admin and superadmin can access tenant data

  ## Indexes
  - Foreign key indexes for performance
  - Status and timestamp indexes for filtering
*/

-- Create mining_projects table
CREATE TABLE IF NOT EXISTS mining_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  project_name text NOT NULL,
  description text DEFAULT '',
  data_source text DEFAULT 'upload',
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'completed', 'archived')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create mining_datasets table
CREATE TABLE IF NOT EXISTS mining_datasets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES mining_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  dataset_name text NOT NULL,
  file_url text,
  row_count integer DEFAULT 0,
  column_count integer DEFAULT 0,
  file_size bigint DEFAULT 0,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create mining_results table
CREATE TABLE IF NOT EXISTS mining_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES mining_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  analysis_type text NOT NULL,
  results jsonb DEFAULT '{}'::jsonb,
  visualizations jsonb DEFAULT '{}'::jsonb,
  metrics jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_mining_projects_user_id ON mining_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_mining_projects_tenant_id ON mining_projects(tenant_id);
CREATE INDEX IF NOT EXISTS idx_mining_projects_status ON mining_projects(status);
CREATE INDEX IF NOT EXISTS idx_mining_projects_created_at ON mining_projects(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mining_datasets_project_id ON mining_datasets(project_id);
CREATE INDEX IF NOT EXISTS idx_mining_datasets_user_id ON mining_datasets(user_id);
CREATE INDEX IF NOT EXISTS idx_mining_datasets_tenant_id ON mining_datasets(tenant_id);

CREATE INDEX IF NOT EXISTS idx_mining_results_project_id ON mining_results(project_id);
CREATE INDEX IF NOT EXISTS idx_mining_results_user_id ON mining_results(user_id);
CREATE INDEX IF NOT EXISTS idx_mining_results_tenant_id ON mining_results(tenant_id);

-- Enable RLS
ALTER TABLE mining_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE mining_datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE mining_results ENABLE ROW LEVEL SECURITY;

-- RLS Policies for mining_projects
CREATE POLICY "Users can view own projects"
  ON mining_projects FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id 
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'superadmin')
      AND (user_profiles.role = 'superadmin' OR user_profiles.tenant_id = mining_projects.tenant_id)
    )
  );

CREATE POLICY "Users can create own projects"
  ON mining_projects FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own projects"
  ON mining_projects FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own projects"
  ON mining_projects FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for mining_datasets
CREATE POLICY "Users can view own datasets"
  ON mining_datasets FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'superadmin')
      AND (user_profiles.role = 'superadmin' OR user_profiles.tenant_id = mining_datasets.tenant_id)
    )
  );

CREATE POLICY "Users can create own datasets"
  ON mining_datasets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own datasets"
  ON mining_datasets FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own datasets"
  ON mining_datasets FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for mining_results
CREATE POLICY "Users can view own results"
  ON mining_results FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'superadmin')
      AND (user_profiles.role = 'superadmin' OR user_profiles.tenant_id = mining_results.tenant_id)
    )
  );

CREATE POLICY "Users can create own results"
  ON mining_results FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own results"
  ON mining_results FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own results"
  ON mining_results FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create updated_at trigger for mining_projects
CREATE OR REPLACE FUNCTION update_mining_projects_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_mining_projects_updated_at
  BEFORE UPDATE ON mining_projects
  FOR EACH ROW
  EXECUTE FUNCTION update_mining_projects_updated_at();
