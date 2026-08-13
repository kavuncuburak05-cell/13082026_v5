-- Create Knowledge Base Table
-- 1. New Tables: agent_knowledge_base
-- 2. Security: RLS enabled with tenant isolation
-- 3. Indexes: agent_id, tenant_id, uploaded_by

CREATE TABLE IF NOT EXISTS agent_knowledge_base (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES ai_agents(id) ON DELETE CASCADE,
  document_name text NOT NULL,
  document_content text,
  document_type text NOT NULL,
  elevenlabs_document_id text,
  file_size bigint DEFAULT 0,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE agent_knowledge_base ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_agent_knowledge_base_agent_id ON agent_knowledge_base(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_knowledge_base_tenant_id ON agent_knowledge_base(tenant_id);
CREATE INDEX IF NOT EXISTS idx_agent_knowledge_base_uploaded_by ON agent_knowledge_base(uploaded_by);

-- RLS Policies

-- Super admins can access all documents
CREATE POLICY "Super admins can view all knowledge base documents"
  ON agent_knowledge_base
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'super_admin'
    )
  );

-- Admins can view documents in their tenant
CREATE POLICY "Admins can view tenant knowledge base documents"
  ON agent_knowledge_base
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
      AND user_profiles.tenant_id = agent_knowledge_base.tenant_id
    )
  );

-- Users can view their own uploaded documents
CREATE POLICY "Users can view own knowledge base documents"
  ON agent_knowledge_base
  FOR SELECT
  TO authenticated
  USING (uploaded_by = auth.uid());

-- Authenticated users can insert documents
CREATE POLICY "Authenticated users can insert knowledge base documents"
  ON agent_knowledge_base
  FOR INSERT
  TO authenticated
  WITH CHECK (uploaded_by = auth.uid());

-- Users can update their own documents
CREATE POLICY "Users can update own knowledge base documents"
  ON agent_knowledge_base
  FOR UPDATE
  TO authenticated
  USING (uploaded_by = auth.uid())
  WITH CHECK (uploaded_by = auth.uid());

-- Users can delete their own documents
CREATE POLICY "Users can delete own knowledge base documents"
  ON agent_knowledge_base
  FOR DELETE
  TO authenticated
  USING (uploaded_by = auth.uid());

-- Admins can delete documents in their tenant
CREATE POLICY "Admins can delete tenant knowledge base documents"
  ON agent_knowledge_base
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
      AND user_profiles.tenant_id = agent_knowledge_base.tenant_id
    )
  );