/*
  # API Keys Permissions System
  
  1. Changes
    - Add permissions column to api_keys table
    - Add rate_limit column for API rate limiting
    - Add description column for better organization
    - Add usage tracking columns
    
  2. Permissions
    - Each API key can have specific module permissions
    - Available modules: customers, agents, analytics, deals, tasks, emails, pipeline, activities
    
  3. Security
    - Maintains existing RLS policies
*/

-- Add new columns to api_keys table
DO $$
BEGIN
  -- Add permissions column (jsonb array of module permissions)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'api_keys' AND column_name = 'permissions'
  ) THEN
    ALTER TABLE api_keys ADD COLUMN permissions jsonb DEFAULT '[]'::jsonb;
  END IF;

  -- Add description column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'api_keys' AND column_name = 'description'
  ) THEN
    ALTER TABLE api_keys ADD COLUMN description text;
  END IF;

  -- Add rate_limit column (requests per minute)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'api_keys' AND column_name = 'rate_limit'
  ) THEN
    ALTER TABLE api_keys ADD COLUMN rate_limit integer DEFAULT 100;
  END IF;

  -- Add usage tracking
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'api_keys' AND column_name = 'total_requests'
  ) THEN
    ALTER TABLE api_keys ADD COLUMN total_requests integer DEFAULT 0;
  END IF;

  -- Add expires_at for optional key expiration
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'api_keys' AND column_name = 'expires_at'
  ) THEN
    ALTER TABLE api_keys ADD COLUMN expires_at timestamptz;
  END IF;
END $$;

-- Create index on permissions for faster lookups
CREATE INDEX IF NOT EXISTS idx_api_keys_permissions ON api_keys USING gin (permissions);

-- Create index on expires_at
CREATE INDEX IF NOT EXISTS idx_api_keys_expires_at ON api_keys (expires_at) WHERE expires_at IS NOT NULL;
