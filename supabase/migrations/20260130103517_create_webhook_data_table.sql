/*
  # Webhook Verileri Tablosu

  1. Yeni Tablo
    - `webhook_data`
      - `id` (uuid, primary key)
      - `tenant_id` (uuid, foreign key)
      - `data` (jsonb) - Gelen webhook verileri
      - `source` (text) - Webhook kaynağı
      - `headers` (jsonb) - HTTP headers
      - `ip_address` (text) - İstek yapan IP
      - `created_at` (timestamptz)
      
  2. Güvenlik
    - RLS aktif
    - Tenant bazlı erişim kontrolü
    - Admin ve superadmin erişimi
    
  3. İndeksler
    - tenant_id için hızlı sorgulama
    - created_at için zaman bazlı sorgular
*/

-- Webhook verileri tablosu
CREATE TABLE IF NOT EXISTS webhook_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  source text,
  headers jsonb,
  ip_address text,
  created_at timestamptz DEFAULT now()
);

-- RLS aktif
ALTER TABLE webhook_data ENABLE ROW LEVEL SECURITY;

-- İndeksler
CREATE INDEX IF NOT EXISTS idx_webhook_data_tenant_id ON webhook_data(tenant_id);
CREATE INDEX IF NOT EXISTS idx_webhook_data_created_at ON webhook_data(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_data_source ON webhook_data(source);

-- RLS Politikaları
CREATE POLICY "Tenant users can view their webhook data"
  ON webhook_data FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert webhook data"
  ON webhook_data FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can delete webhook data"
  ON webhook_data FOR DELETE
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'superadmin')
    )
  );