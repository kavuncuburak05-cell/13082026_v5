/*
  # Add Sanormalizasyon Advanced Features

  1. New Tables
    - `normalization_review_comments`
      - `id` (uuid, primary key)
      - `session_id` (uuid, references normalization_sessions)
      - `user_id` (uuid, references auth.users)
      - `user_email` (text)
      - `comment` (text)
      - `status` (text: pending, approved, rejected)
      - `assigned_to` (uuid, nullable)
      - `session_title` (text, nullable)
      - `created_at` (timestamptz)

  2. Modified Tables
    - `tenants`: Add normalization_webhook_url, normalization_webhook_enabled columns

  3. Security
    - Enable RLS on normalization_review_comments
    - Policies for authenticated users within same tenant
*/

-- Review comments table for team collaboration
CREATE TABLE IF NOT EXISTS normalization_review_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  user_email text NOT NULL DEFAULT '',
  comment text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  assigned_to uuid,
  session_title text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE normalization_review_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view review comments in their tenant"
  ON normalization_review_comments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up1
      JOIN user_profiles up2 ON up1.tenant_id = up2.tenant_id
      WHERE up1.id = auth.uid()
      AND up2.id = normalization_review_comments.user_id
    )
  );

CREATE POLICY "Users can insert their own review comments"
  ON normalization_review_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update review comments in their tenant"
  ON normalization_review_comments
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles up1
      JOIN user_profiles up2 ON up1.tenant_id = up2.tenant_id
      WHERE up1.id = auth.uid()
      AND up2.id = normalization_review_comments.user_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles up1
      JOIN user_profiles up2 ON up1.tenant_id = up2.tenant_id
      WHERE up1.id = auth.uid()
      AND up2.id = normalization_review_comments.user_id
    )
  );

CREATE POLICY "Admins can delete review comments"
  ON normalization_review_comments
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

-- Add webhook columns to tenants
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'normalization_webhook_url'
  ) THEN
    ALTER TABLE tenants ADD COLUMN normalization_webhook_url text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'normalization_webhook_enabled'
  ) THEN
    ALTER TABLE tenants ADD COLUMN normalization_webhook_enabled boolean DEFAULT false;
  END IF;
END $$;
