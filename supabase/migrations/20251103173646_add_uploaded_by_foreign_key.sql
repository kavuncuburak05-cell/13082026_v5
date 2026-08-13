/*
  # Add Foreign Key for uploaded_by Column

  ## Summary
  Adds foreign key constraint for uploaded_by column in agent_knowledge_base table.

  ## Changes Made
  1. Add foreign key constraint from agent_knowledge_base.uploaded_by to auth.users.id
  2. Add ON DELETE SET NULL to preserve records when uploader is deleted

  ## Security
  - Maintains referential integrity
  - Preserves knowledge base records even if uploader account is deleted
*/

-- Add foreign key constraint for uploaded_by if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'agent_knowledge_base_uploaded_by_fkey' 
    AND table_name = 'agent_knowledge_base'
  ) THEN
    ALTER TABLE agent_knowledge_base 
    ADD CONSTRAINT agent_knowledge_base_uploaded_by_fkey 
    FOREIGN KEY (uploaded_by) 
    REFERENCES auth.users(id) 
    ON DELETE SET NULL;
  END IF;
END $$;
