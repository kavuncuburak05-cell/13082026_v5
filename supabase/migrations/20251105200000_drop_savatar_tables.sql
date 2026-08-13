/*
  # Drop All Savatar Tables and Related Objects

  1. Drop Tables
    - Drop `savatar_conversation_logs` table
    - Drop `savatar_knowledge_base` table
    - Drop `savatar_conversations` table
    - Drop `savatar_avatars` table

  2. Remove Configuration
    - Remove NVIDIA ACE API keys from tenants table
    - Remove OpenAI API key from tenants table

  3. Important Notes
    - CASCADE will automatically drop all dependent objects
    - All data will be permanently deleted
    - This action cannot be undone
*/

-- Drop tables in correct order (respecting foreign keys)
DROP TABLE IF EXISTS savatar_conversation_logs CASCADE;
DROP TABLE IF EXISTS savatar_knowledge_base CASCADE;
DROP TABLE IF EXISTS savatar_conversations CASCADE;
DROP TABLE IF EXISTS savatar_avatars CASCADE;

-- Remove Savatar-related columns from tenants table
ALTER TABLE tenants
  DROP COLUMN IF EXISTS nvidia_api_key,
  DROP COLUMN IF EXISTS nvidia_audio2face_endpoint,
  DROP COLUMN IF EXISTS openai_api_key;

-- Drop any remaining functions related to Savatar
DROP FUNCTION IF EXISTS update_savatar_avatars_updated_at() CASCADE;
