/*
  # Fix AI Agents RLS for Tenant Users

  ## Summary
  Enables tenant users to create, update, and delete AI agents within their own tenant.
  Adds complete RLS policies for knowledge base documents.

  ## Changes Made

  ### AI Agents Table
  1. **INSERT Policy**: Allow authenticated users to create agents in their own tenant
  2. **UPDATE Policy**: Allow authenticated users to update agents in their own tenant
  3. **DELETE Policy**: Allow authenticated users to delete agents in their own tenant

  ### Agent Knowledge Base Table
  1. **SELECT Policy**: Allow users to view knowledge base documents in their tenant
  2. **INSERT Policy**: Allow users to upload documents for agents in their tenant
  3. **UPDATE Policy**: Allow users to update their own uploaded documents
  4. **DELETE Policy**: Allow users to delete their own uploaded documents

  ## Security
  - All policies enforce tenant isolation
  - Users can only access data within their tenant
  - Superadmins retain full access to all data
  - Document uploads are tracked by user_id
*/

-- ============================================================================
-- AI Agents Table: Allow tenant users to manage agents
-- ============================================================================

-- Drop existing policies to recreate them
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can create agents in their tenant" ON ai_agents;
  DROP POLICY IF EXISTS "Users can update agents in their tenant" ON ai_agents;
  DROP POLICY IF EXISTS "Users can delete agents in their tenant" ON ai_agents;
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

-- Allow authenticated users to create agents in their own tenant
CREATE POLICY "Users can create agents in their tenant"
  ON ai_agents FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Allow authenticated users to update agents in their own tenant
CREATE POLICY "Users can update agents in their tenant"
  ON ai_agents FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- Allow authenticated users to delete agents in their own tenant
CREATE POLICY "Users can delete agents in their tenant"
  ON ai_agents FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

-- ============================================================================
-- Agent Knowledge Base Table: Complete RLS policies
-- ============================================================================

-- Drop existing policies to recreate them
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can view knowledge base in their tenant" ON agent_knowledge_base;
  DROP POLICY IF EXISTS "Users can upload documents in their tenant" ON agent_knowledge_base;
  DROP POLICY IF EXISTS "Users can update their own documents" ON agent_knowledge_base;
  DROP POLICY IF EXISTS "Users can delete their own documents" ON agent_knowledge_base;
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

-- Allow users to view knowledge base documents in their tenant
CREATE POLICY "Users can view knowledge base in their tenant"
  ON agent_knowledge_base FOR SELECT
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

-- Allow users to upload documents for agents in their tenant
CREATE POLICY "Users can upload documents in their tenant"
  ON agent_knowledge_base FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
    AND agent_id IN (
      SELECT id FROM ai_agents WHERE tenant_id IN (
        SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

-- Allow users to update their own uploaded documents
CREATE POLICY "Users can update their own documents"
  ON agent_knowledge_base FOR UPDATE
  TO authenticated
  USING (uploaded_by = auth.uid())
  WITH CHECK (uploaded_by = auth.uid());

-- Allow users to delete their own uploaded documents
CREATE POLICY "Users can delete their own documents"
  ON agent_knowledge_base FOR DELETE
  TO authenticated
  USING (
    uploaded_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'superadmin')
      AND (
        role = 'superadmin' 
        OR tenant_id = agent_knowledge_base.tenant_id
      )
    )
  );

-- ============================================================================
-- Create indexes for better query performance
-- ============================================================================

-- Index for ai_agents tenant queries
CREATE INDEX IF NOT EXISTS idx_ai_agents_tenant_id 
  ON ai_agents(tenant_id);

-- Index for ai_agents user queries
CREATE INDEX IF NOT EXISTS idx_ai_agents_user_id 
  ON ai_agents(user_id);

-- Index for knowledge_base tenant queries
CREATE INDEX IF NOT EXISTS idx_knowledge_base_tenant_id 
  ON agent_knowledge_base(tenant_id);

-- Index for knowledge_base agent queries
CREATE INDEX IF NOT EXISTS idx_knowledge_base_agent_id 
  ON agent_knowledge_base(agent_id);

-- Index for knowledge_base uploader queries
CREATE INDEX IF NOT EXISTS idx_knowledge_base_uploaded_by 
  ON agent_knowledge_base(uploaded_by);
