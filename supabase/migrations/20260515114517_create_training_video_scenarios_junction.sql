/*
  # Create training_video_scenarios junction table

  1. New Tables
    - `training_video_scenarios`
      - `id` (uuid, primary key)
      - `training_video_id` (uuid, references training_videos)
      - `agent_id` (uuid, references ai_agents)
      - `tenant_id` (uuid, references tenants)
      - `created_at` (timestamptz)
    - Unique constraint on (training_video_id, agent_id) to prevent duplicates

  2. Security
    - Enable RLS on `training_video_scenarios`
    - Policies for authenticated users within same tenant
    - Admin/superadmin can manage, users can read

  3. Notes
    - This replaces the single agent_id column on training_videos with a many-to-many relationship
    - Existing agent_id data will be migrated to this new table
*/

-- Create junction table
CREATE TABLE IF NOT EXISTS training_video_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_video_id uuid NOT NULL REFERENCES training_videos(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(training_video_id, agent_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_training_video_scenarios_video ON training_video_scenarios(training_video_id);
CREATE INDEX IF NOT EXISTS idx_training_video_scenarios_agent ON training_video_scenarios(agent_id);
CREATE INDEX IF NOT EXISTS idx_training_video_scenarios_tenant ON training_video_scenarios(tenant_id);

-- Enable RLS
ALTER TABLE training_video_scenarios ENABLE ROW LEVEL SECURITY;

-- Select policy: authenticated users can read scenarios in their tenant
CREATE POLICY "Users can view training video scenarios in their tenant"
  ON training_video_scenarios
  FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up WHERE up.id = auth.uid()
    )
  );

-- Insert policy: admin/superadmin can link scenarios
CREATE POLICY "Admins can link scenarios to training videos"
  ON training_video_scenarios
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up 
      WHERE up.id = auth.uid() 
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Delete policy: admin/superadmin can unlink scenarios
CREATE POLICY "Admins can unlink scenarios from training videos"
  ON training_video_scenarios
  FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up 
      WHERE up.id = auth.uid() 
      AND up.role IN ('admin', 'superadmin')
    )
  );

-- Migrate existing agent_id data from training_videos to the new junction table
INSERT INTO training_video_scenarios (training_video_id, agent_id, tenant_id)
SELECT tv.id, tv.agent_id, tv.tenant_id
FROM training_videos tv
WHERE tv.agent_id IS NOT NULL
ON CONFLICT (training_video_id, agent_id) DO NOTHING;
