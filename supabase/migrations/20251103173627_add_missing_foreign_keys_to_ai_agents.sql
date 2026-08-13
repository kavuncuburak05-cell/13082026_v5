/*
  # Add Missing Foreign Keys to AI Agents Table

  ## Summary
  Adds foreign key constraints for user_id column in ai_agents table
  to enable proper relationship queries in Supabase.

  ## Changes Made
  1. Add foreign key constraint from ai_agents.user_id to auth.users.id
  2. Add ON DELETE CASCADE to maintain data integrity

  ## Security
  - Maintains referential integrity
  - Ensures orphaned records are cleaned up on user deletion
*/

-- Add foreign key constraint for user_id if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'ai_agents_user_id_fkey' 
    AND table_name = 'ai_agents'
  ) THEN
    ALTER TABLE ai_agents 
    ADD CONSTRAINT ai_agents_user_id_fkey 
    FOREIGN KEY (user_id) 
    REFERENCES auth.users(id) 
    ON DELETE CASCADE;
  END IF;
END $$;
