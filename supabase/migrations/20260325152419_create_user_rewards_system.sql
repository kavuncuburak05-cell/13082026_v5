/*
  # Create User Rewards System

  1. New Tables
    - `user_rewards`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, FK to tenants - tenant isolation)
      - `user_id` (uuid, FK to auth.users - the user receiving the reward)
      - `awarded_by` (uuid, FK to auth.users - admin who gave the reward)
      - `reward_type` (text - category of reward)
      - `reward_name` (text - display name of the reward)
      - `reward_icon` (text - emoji or icon identifier)
      - `description` (text - reason / description for the award)
      - `points` (integer - bonus points associated with the reward)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `user_rewards` table
    - Admins/superadmins can insert, update, delete rewards within their tenant
    - All authenticated users within tenant can read rewards
    - Users can see rewards assigned to them

  3. Important Notes
    - Reward types include: performance, improvement, consistency, teamwork, leadership, innovation, milestone
    - Points are bonus points added to the leaderboard score
*/

CREATE TABLE IF NOT EXISTS user_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  awarded_by uuid NOT NULL REFERENCES auth.users(id),
  reward_type text NOT NULL DEFAULT 'performance',
  reward_name text NOT NULL,
  reward_icon text NOT NULL DEFAULT 'trophy',
  description text NOT NULL DEFAULT '',
  points integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_rewards ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_user_rewards_tenant_id ON user_rewards(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_rewards_user_id ON user_rewards(user_id);
CREATE INDEX IF NOT EXISTS idx_user_rewards_created_at ON user_rewards(created_at DESC);

CREATE POLICY "Authenticated users can read tenant rewards"
  ON user_rewards FOR SELECT
  TO authenticated
  USING (
    tenant_id = (SELECT user_profiles.tenant_id FROM user_profiles WHERE user_profiles.id = auth.uid())
  );

CREATE POLICY "Admins can insert rewards"
  ON user_rewards FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = (SELECT user_profiles.tenant_id FROM user_profiles WHERE user_profiles.id = auth.uid())
    AND (SELECT user_profiles.role FROM user_profiles WHERE user_profiles.id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can update rewards"
  ON user_rewards FOR UPDATE
  TO authenticated
  USING (
    tenant_id = (SELECT user_profiles.tenant_id FROM user_profiles WHERE user_profiles.id = auth.uid())
    AND (SELECT user_profiles.role FROM user_profiles WHERE user_profiles.id = auth.uid()) IN ('admin', 'superadmin')
  )
  WITH CHECK (
    tenant_id = (SELECT user_profiles.tenant_id FROM user_profiles WHERE user_profiles.id = auth.uid())
    AND (SELECT user_profiles.role FROM user_profiles WHERE user_profiles.id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admins can delete rewards"
  ON user_rewards FOR DELETE
  TO authenticated
  USING (
    tenant_id = (SELECT user_profiles.tenant_id FROM user_profiles WHERE user_profiles.id = auth.uid())
    AND (SELECT user_profiles.role FROM user_profiles WHERE user_profiles.id = auth.uid()) IN ('admin', 'superadmin')
  );
