/*
  # Add Vapi support to conversation_logs table

  1. Changes
    - Add `platform` column to distinguish between ElevenLabs and Vapi calls
    - Add `vapi_call_id` column for Vapi call ID (unique)
    - Add `vapi_assistant_id` column for Vapi assistant ID
    - Add `cost` column for call cost
    - Add `cost_breakdown` jsonb column for detailed cost breakdown
    - Add `call_type` column for inbound/outbound/web
    - Add `phone_number` column for phone number used
    - Add `customer_number` column for customer phone number
    - Add `transcript` jsonb column for full conversation transcript
    - Add `analysis` jsonb column for call analysis data
    - Add `artifact` jsonb column for recording URLs and metadata
    - Make elevenlabs_agent_id nullable (only for ElevenLabs calls)
    - Make conversation_id nullable and non-unique (Vapi uses vapi_call_id)

  2. Indexes
    - Add index on vapi_call_id for quick lookups
    - Add index on platform for filtering
    - Add index on vapi_assistant_id for agent filtering

  3. Notes
    - Both ElevenLabs and Vapi calls will be stored in same table
    - Platform field distinguishes the source: 'elevenlabs' or 'vapi'
    - This enables unified call history view across both platforms
*/

-- Add new columns
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS platform text DEFAULT 'elevenlabs';
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS vapi_call_id text;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS vapi_assistant_id text;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS cost numeric(10, 6);
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS cost_breakdown jsonb;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS call_type text;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS phone_number text;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS customer_number text;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS transcript jsonb;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS analysis jsonb;
ALTER TABLE conversation_logs ADD COLUMN IF NOT EXISTS artifact jsonb;

-- Make elevenlabs_agent_id nullable (not required for Vapi calls)
ALTER TABLE conversation_logs ALTER COLUMN elevenlabs_agent_id DROP NOT NULL;

-- Make conversation_id nullable and non-unique (Vapi doesn't use it)
ALTER TABLE conversation_logs ALTER COLUMN conversation_id DROP NOT NULL;
DROP INDEX IF EXISTS idx_conversation_logs_conversation_id;
CREATE INDEX IF NOT EXISTS idx_conversation_logs_conversation_id ON conversation_logs(conversation_id) WHERE conversation_id IS NOT NULL;

-- Add unique constraint for vapi_call_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_conversation_logs_vapi_call_id ON conversation_logs(vapi_call_id) WHERE vapi_call_id IS NOT NULL;

-- Add indexes for Vapi fields
CREATE INDEX IF NOT EXISTS idx_conversation_logs_platform ON conversation_logs(platform);
CREATE INDEX IF NOT EXISTS idx_conversation_logs_vapi_assistant_id ON conversation_logs(vapi_assistant_id) WHERE vapi_assistant_id IS NOT NULL;

-- Add check constraint for platform
ALTER TABLE conversation_logs DROP CONSTRAINT IF EXISTS check_platform_valid;
ALTER TABLE conversation_logs ADD CONSTRAINT check_platform_valid 
  CHECK (platform IN ('elevenlabs', 'vapi'));

-- Ensure either conversation_id (ElevenLabs) or vapi_call_id (Vapi) exists
ALTER TABLE conversation_logs DROP CONSTRAINT IF EXISTS check_call_id_exists;
ALTER TABLE conversation_logs ADD CONSTRAINT check_call_id_exists
  CHECK (
    (platform = 'elevenlabs' AND conversation_id IS NOT NULL) OR
    (platform = 'vapi' AND vapi_call_id IS NOT NULL)
  );
