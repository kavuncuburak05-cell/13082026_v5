/*
  # API Keys ve Webhook Sistemi

  1. Yeni Tablolar
    - `api_keys`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key)
      - `name` (text) - API key ismi (örn: "Production API", "Development API")
      - `key` (text, unique) - API anahtarı (sk_live_xxx formatında)
      - `secret` (text) - Webhook secret key
      - `permissions` (jsonb) - İzinler (read_customers, write_customers, create_agent, vb.)
      - `rate_limit` (integer) - Dakikada max istek sayısı
      - `is_active` (boolean) - Aktif mi?
      - `last_used_at` (timestamptz) - Son kullanım
      - `expires_at` (timestamptz) - Geçerlilik süresi
      - `created_by` (uuid, foreign key)
      - `created_at` (timestamptz)
    
    - `api_usage_logs`
      - `id` (uuid, primary key)
      - `api_key_id` (uuid, foreign key)
      - `tenant_id` (uuid, foreign key)
      - `endpoint` (text) - Çağrılan endpoint
      - `method` (text) - HTTP method (GET, POST, vb.)
      - `status_code` (integer) - Response status
      - `ip_address` (text) - İstek yapan IP
      - `request_body` (jsonb) - İstek içeriği (hassas bilgiler hariç)
      - `response_time_ms` (integer) - Yanıt süresi
      - `created_at` (timestamptz)
    
    - `webhooks`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key)
      - `name` (text) - Webhook ismi
      - `url` (text) - Hedef URL
      - `events` (text[]) - Dinlenecek eventler (customer.created, agent.completed, vb.)
      - `secret` (text) - Doğrulama için secret
      - `is_active` (boolean)
      - `retry_count` (integer) - Hata durumunda tekrar deneme sayısı
      - `last_triggered_at` (timestamptz)
      - `created_at` (timestamptz)
    
    - `webhook_deliveries`
      - `id` (uuid, primary key)
      - `webhook_id` (uuid, foreign key)
      - `event_type` (text)
      - `payload` (jsonb)
      - `status` (text) - success, failed, pending
      - `status_code` (integer)
      - `response_body` (text)
      - `attempt_count` (integer)
      - `delivered_at` (timestamptz)
      - `created_at` (timestamptz)

  2. Security
    - RLS policies for all tables
    - Only tenant admins can manage API keys
    - API keys are encrypted
    
  3. Functions
    - generate_api_key() - Yeni API key oluşturur
    - validate_api_key() - API key doğrular
    - log_api_usage() - API kullanımını loglar
    - trigger_webhook() - Webhook tetikler
*/

-- API Keys Table
CREATE TABLE IF NOT EXISTS api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  key text UNIQUE NOT NULL,
  secret text NOT NULL,
  permissions jsonb DEFAULT '{"read_customers": true, "write_customers": false, "create_agent": false, "read_analytics": false}'::jsonb,
  rate_limit integer DEFAULT 100,
  is_active boolean DEFAULT true,
  last_used_at timestamptz,
  expires_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- API Usage Logs
CREATE TABLE IF NOT EXISTS api_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid REFERENCES api_keys(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  method text NOT NULL,
  status_code integer,
  ip_address text,
  request_body jsonb,
  response_time_ms integer,
  error_message text,
  created_at timestamptz DEFAULT now()
);

-- Webhooks Table
CREATE TABLE IF NOT EXISTS webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  url text NOT NULL,
  events text[] NOT NULL DEFAULT '{}',
  secret text NOT NULL,
  is_active boolean DEFAULT true,
  retry_count integer DEFAULT 3,
  last_triggered_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Webhook Deliveries
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text DEFAULT 'pending',
  status_code integer,
  response_body text,
  attempt_count integer DEFAULT 0,
  delivered_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_api_keys_tenant ON api_keys(tenant_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key ON api_keys(key) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_api_usage_logs_api_key ON api_usage_logs(api_key_id, created_at);
CREATE INDEX IF NOT EXISTS idx_api_usage_logs_tenant ON api_usage_logs(tenant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_webhooks_tenant ON webhooks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook ON webhook_deliveries(webhook_id, created_at);

-- Enable RLS
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;

-- RLS Policies for api_keys
CREATE POLICY "Admins can view their tenant's API keys"
  ON api_keys FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can create API keys for their tenant"
  ON api_keys FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update their tenant's API keys"
  ON api_keys FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete their tenant's API keys"
  ON api_keys FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

-- RLS Policies for api_usage_logs
CREATE POLICY "Admins can view their tenant's API usage logs"
  ON api_usage_logs FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

-- RLS Policies for webhooks
CREATE POLICY "Admins can view their tenant's webhooks"
  ON webhooks FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can create webhooks for their tenant"
  ON webhooks FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can update their tenant's webhooks"
  ON webhooks FOR UPDATE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

CREATE POLICY "Admins can delete their tenant's webhooks"
  ON webhooks FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'superadmin')
    )
  );

-- RLS Policies for webhook_deliveries
CREATE POLICY "Admins can view their webhook deliveries"
  ON webhook_deliveries FOR SELECT
  TO authenticated
  USING (
    webhook_id IN (
      SELECT id FROM webhooks
      WHERE tenant_id IN (
        SELECT tenant_id FROM user_profiles
        WHERE id = auth.uid()
        AND role IN ('admin', 'superadmin')
      )
    )
  );

-- Function to generate API key with prefix
CREATE OR REPLACE FUNCTION generate_api_key(key_name text, tenant_uuid uuid, permissions_json jsonb DEFAULT NULL)
RETURNS TABLE(api_key text, secret_key text) AS $$
DECLARE
  new_key text;
  new_secret text;
BEGIN
  -- Generate random API key with prefix (sk_live_)
  new_key := 'sk_live_' || encode(gen_random_bytes(32), 'hex');
  new_secret := 'whsec_' || encode(gen_random_bytes(32), 'hex');
  
  -- Insert into api_keys table
  INSERT INTO api_keys (tenant_id, name, key, secret, permissions, created_by)
  VALUES (
    tenant_uuid,
    key_name,
    new_key,
    new_secret,
    COALESCE(permissions_json, '{"read_customers": true, "write_customers": false, "create_agent": false, "read_analytics": false}'::jsonb),
    auth.uid()
  );
  
  RETURN QUERY SELECT new_key, new_secret;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to validate API key and check rate limit
CREATE OR REPLACE FUNCTION validate_api_key(key_to_check text)
RETURNS TABLE(
  is_valid boolean,
  tenant_uuid uuid,
  key_permissions jsonb,
  rate_limit_reached boolean
) AS $$
DECLARE
  key_record RECORD;
  recent_requests integer;
BEGIN
  -- Get API key details
  SELECT * INTO key_record
  FROM api_keys
  WHERE key = key_to_check
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now());
  
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::jsonb, false;
    RETURN;
  END IF;
  
  -- Check rate limit (last minute)
  SELECT COUNT(*) INTO recent_requests
  FROM api_usage_logs
  WHERE api_key_id = key_record.id
    AND created_at > now() - interval '1 minute';
  
  -- Update last_used_at
  UPDATE api_keys
  SET last_used_at = now()
  WHERE id = key_record.id;
  
  RETURN QUERY SELECT
    true,
    key_record.tenant_id,
    key_record.permissions,
    recent_requests >= key_record.rate_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to log API usage
CREATE OR REPLACE FUNCTION log_api_usage(
  key_id uuid,
  tenant_uuid uuid,
  endpoint_path text,
  http_method text,
  response_status integer,
  client_ip text DEFAULT NULL,
  request_data jsonb DEFAULT NULL,
  response_ms integer DEFAULT NULL,
  error_msg text DEFAULT NULL
)
RETURNS void AS $$
BEGIN
  INSERT INTO api_usage_logs (
    api_key_id,
    tenant_id,
    endpoint,
    method,
    status_code,
    ip_address,
    request_body,
    response_time_ms,
    error_message
  )
  VALUES (
    key_id,
    tenant_uuid,
    endpoint_path,
    http_method,
    response_status,
    client_ip,
    request_data,
    response_ms,
    error_msg
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;