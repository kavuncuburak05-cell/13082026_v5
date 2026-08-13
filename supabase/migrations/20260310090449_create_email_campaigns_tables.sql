/*
  # Create Email Marketing Tables

  1. New Tables
    - `email_campaigns`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `user_id` (uuid, foreign key to auth.users)
      - `name` (text) - campaign name
      - `subject` (text) - email subject line
      - `body_html` (text) - email body in HTML
      - `body_text` (text) - plain text fallback
      - `status` (text) - draft, scheduled, sending, sent, failed
      - `scheduled_at` (timestamptz) - when to send
      - `sent_at` (timestamptz) - when actually sent
      - `recipient_count` (integer) - total recipients
      - `sent_count` (integer) - successfully sent
      - `failed_count` (integer) - failed deliveries
      - `opened_count` (integer) - opened emails
      - `clicked_count` (integer) - clicked links
      - `metadata` (jsonb) - extra config (sender name, reply-to, etc.)
      - `webhook_response` (jsonb) - response from n8n webhook
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `email_recipients`
      - `id` (uuid, primary key)
      - `campaign_id` (uuid, foreign key to email_campaigns)
      - `tenant_id` (uuid, foreign key to tenants)
      - `email` (text) - recipient email address
      - `name` (text) - recipient name
      - `status` (text) - pending, sent, failed, opened, clicked, bounced
      - `sent_at` (timestamptz)
      - `opened_at` (timestamptz)
      - `clicked_at` (timestamptz)
      - `error_message` (text) - error details if failed
      - `metadata` (jsonb) - extra recipient data for personalization
      - `created_at` (timestamptz)

    - `email_templates`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key to tenants)
      - `user_id` (uuid, foreign key to auth.users)
      - `name` (text) - template name
      - `subject` (text) - default subject
      - `body_html` (text) - template HTML
      - `body_text` (text) - template plain text
      - `category` (text) - marketing, transactional, newsletter, etc.
      - `is_default` (boolean) - system default template
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - RLS enabled on all tables
    - Users can manage their own campaigns
    - Admins can see all tenant campaigns
    - Superadmins have cross-tenant access

  3. Indexes
    - campaign status, tenant_id, user_id, scheduled_at
    - recipient campaign_id, email, status
    - template tenant_id, category
*/

-- Email Campaigns table
CREATE TABLE IF NOT EXISTS email_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body_html text NOT NULL DEFAULT '',
  body_text text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'sent', 'failed', 'cancelled')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  recipient_count integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  opened_count integer NOT NULL DEFAULT 0,
  clicked_count integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  webhook_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE email_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own campaigns"
  ON email_campaigns FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view tenant campaigns"
  ON email_campaigns FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can insert own campaigns"
  ON email_campaigns FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own campaigns"
  ON email_campaigns FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own campaigns"
  ON email_campaigns FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_email_campaigns_tenant ON email_campaigns(tenant_id);
CREATE INDEX IF NOT EXISTS idx_email_campaigns_user ON email_campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_email_campaigns_status ON email_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_email_campaigns_scheduled ON email_campaigns(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_email_campaigns_created ON email_campaigns(created_at DESC);

-- Email Recipients table
CREATE TABLE IF NOT EXISTS email_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES email_campaigns(id) ON DELETE CASCADE NOT NULL,
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  email text NOT NULL,
  name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'opened', 'clicked', 'bounced', 'unsubscribed')),
  sent_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  error_message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE email_recipients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view recipients of own campaigns"
  ON email_recipients FOR SELECT
  TO authenticated
  USING (
    campaign_id IN (
      SELECT ec.id FROM email_campaigns ec WHERE ec.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view tenant recipients"
  ON email_recipients FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can insert recipients for own campaigns"
  ON email_recipients FOR INSERT
  TO authenticated
  WITH CHECK (
    campaign_id IN (
      SELECT ec.id FROM email_campaigns ec WHERE ec.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update recipients of own campaigns"
  ON email_recipients FOR UPDATE
  TO authenticated
  USING (
    campaign_id IN (
      SELECT ec.id FROM email_campaigns ec WHERE ec.user_id = auth.uid()
    )
  )
  WITH CHECK (
    campaign_id IN (
      SELECT ec.id FROM email_campaigns ec WHERE ec.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete recipients of own campaigns"
  ON email_recipients FOR DELETE
  TO authenticated
  USING (
    campaign_id IN (
      SELECT ec.id FROM email_campaigns ec WHERE ec.user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_email_recipients_campaign ON email_recipients(campaign_id);
CREATE INDEX IF NOT EXISTS idx_email_recipients_tenant ON email_recipients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_email_recipients_email ON email_recipients(email);
CREATE INDEX IF NOT EXISTS idx_email_recipients_status ON email_recipients(status);

-- Email Templates table
CREATE TABLE IF NOT EXISTS email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body_html text NOT NULL DEFAULT '',
  body_text text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'marketing' CHECK (category IN ('marketing', 'transactional', 'newsletter', 'announcement', 'follow_up')),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE email_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own templates"
  ON email_templates FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view tenant templates"
  ON email_templates FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT up.tenant_id FROM user_profiles up
      WHERE up.id = auth.uid() AND up.role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Users can insert own templates"
  ON email_templates FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own templates"
  ON email_templates FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own templates"
  ON email_templates FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_email_templates_tenant ON email_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_email_templates_user ON email_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_email_templates_category ON email_templates(category);

-- Auto-update updated_at triggers
CREATE OR REPLACE FUNCTION update_email_campaigns_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_email_campaigns_updated_at'
  ) THEN
    CREATE TRIGGER set_email_campaigns_updated_at
      BEFORE UPDATE ON email_campaigns
      FOR EACH ROW EXECUTE FUNCTION update_email_campaigns_updated_at();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION update_email_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_email_templates_updated_at'
  ) THEN
    CREATE TRIGGER set_email_templates_updated_at
      BEFORE UPDATE ON email_templates
      FOR EACH ROW EXECUTE FUNCTION update_email_templates_updated_at();
  END IF;
END $$;
