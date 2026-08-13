/*
  # Create Sanormalizasyon Module

  1. New Tables
    - `normalization_sessions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `tenant_id` (uuid, references tenants)
      - `title` (text) - session title
      - `input_text` (text) - original STT text
      - `output_text` (text) - normalized/corrected text
      - `source` (text) - source of text (manual, vapi, whisper, etc.)
      - `status` (text) - pending, processing, completed, failed
      - `error_count` (integer) - number of errors found
      - `corrections` (jsonb) - array of corrections made
      - `metrics` (jsonb) - analysis metrics (vowel harmony errors, suffix errors, etc.)
      - `processing_time_ms` (integer) - how long processing took
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `normalization_rules`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `name` (text) - rule name
      - `category` (text) - vowel_harmony, consonant_mutation, spelling, punctuation, etc.
      - `pattern` (text) - regex or pattern to match
      - `replacement` (text) - replacement text
      - `is_active` (boolean)
      - `priority` (integer)
      - `created_at` (timestamptz)

    - `normalization_dictionaries`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, references tenants)
      - `word` (text) - the word
      - `correct_form` (text) - correct form of the word
      - `category` (text) - domain category
      - `created_at` (timestamptz)

  2. Schema Changes
    - Add `module_sanormalizasyon` column to tenants table

  3. Security
    - Enable RLS on all new tables
    - Add policies for authenticated users within same tenant
*/

-- Add module column to tenants
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'module_sanormalizasyon'
  ) THEN
    ALTER TABLE tenants ADD COLUMN module_sanormalizasyon boolean DEFAULT false;
  END IF;
END $$;

-- Create normalization_sessions table
CREATE TABLE IF NOT EXISTS normalization_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  tenant_id uuid REFERENCES tenants(id),
  title text NOT NULL DEFAULT '',
  input_text text NOT NULL,
  output_text text DEFAULT '',
  source text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'pending',
  error_count integer DEFAULT 0,
  corrections jsonb DEFAULT '[]'::jsonb,
  metrics jsonb DEFAULT '{}'::jsonb,
  processing_time_ms integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_status CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  CONSTRAINT valid_source CHECK (source IN ('manual', 'vapi', 'whisper', 'google_stt', 'azure_stt', 'api', 'other'))
);

ALTER TABLE normalization_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own tenant normalization sessions"
  ON normalization_sessions FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own normalization sessions"
  ON normalization_sessions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own normalization sessions"
  ON normalization_sessions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can delete normalization sessions in tenant"
  ON normalization_sessions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_sessions.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

-- Create normalization_rules table
CREATE TABLE IF NOT EXISTS normalization_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'spelling',
  pattern text NOT NULL,
  replacement text NOT NULL DEFAULT '',
  is_active boolean DEFAULT true,
  priority integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT valid_rule_category CHECK (category IN ('vowel_harmony', 'consonant_mutation', 'spelling', 'punctuation', 'conjunction', 'suffix', 'capitalization', 'custom'))
);

ALTER TABLE normalization_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view tenant normalization rules"
  ON normalization_rules FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can insert normalization rules"
  ON normalization_rules FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_rules.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update normalization rules"
  ON normalization_rules FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_rules.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_rules.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete normalization rules"
  ON normalization_rules FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_rules.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

-- Create normalization_dictionaries table
CREATE TABLE IF NOT EXISTS normalization_dictionaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id),
  word text NOT NULL,
  correct_form text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE normalization_dictionaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view tenant dictionaries"
  ON normalization_dictionaries FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can insert dictionary entries"
  ON normalization_dictionaries FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_dictionaries.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update dictionary entries"
  ON normalization_dictionaries FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_dictionaries.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_dictionaries.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete dictionary entries"
  ON normalization_dictionaries FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid()
      AND tenant_id = normalization_dictionaries.tenant_id
      AND role IN ('admin', 'superadmin')
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_normalization_sessions_user_id ON normalization_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_normalization_sessions_tenant_id ON normalization_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_normalization_sessions_status ON normalization_sessions(status);
CREATE INDEX IF NOT EXISTS idx_normalization_sessions_created_at ON normalization_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_normalization_rules_tenant_id ON normalization_rules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_normalization_rules_category ON normalization_rules(category);
CREATE INDEX IF NOT EXISTS idx_normalization_dictionaries_tenant_id ON normalization_dictionaries(tenant_id);
CREATE INDEX IF NOT EXISTS idx_normalization_dictionaries_word ON normalization_dictionaries(word);
