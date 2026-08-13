/*
  # Add VAPI Document ID to Knowledge Base

  1. Changes
    - Add `vapi_document_id` column to `agent_knowledge_base` table
    - This will store the VAPI file ID when documents are uploaded to VAPI

  2. Notes
    - Column is nullable because existing records may not have VAPI document IDs
    - Only relevant for agents using VAPI platform
*/

ALTER TABLE agent_knowledge_base
ADD COLUMN IF NOT EXISTS vapi_document_id text;

CREATE INDEX IF NOT EXISTS idx_agent_knowledge_base_vapi_document_id 
  ON agent_knowledge_base(vapi_document_id);