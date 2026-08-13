/*
  # Saliytcs LLM Egitim Merkezi

  Saliytcs icinde LLM tabanli egitim merkezi yapisi olusturulur. Kullanicilar kampanya
  verileri gibi egitim materyallerini yukler, bu verilerle bir "model" olusturur ve
  sonra cagrilara ait text verilerini bu model uzerinden analiz eder.

  1. Yeni Tablolar
    - `saliytcs_models`
      - `id` (uuid, PK)
      - `tenant_id` (uuid, FK to tenants) - Tenant izolasyonu
      - `user_id` (uuid, FK to auth.users) - Modeli olusturan kullanici
      - `name` (text) - Model adi
      - `description` (text) - Model aciklamasi
      - `system_prompt` (text) - Modelin analiz icin kullanacagi sistem istemi
      - `provider` (text) - LLM saglayicisi (openai, gemini, groq)
      - `model_identifier` (text) - Kullanilacak LLM modeli
      - `temperature` (numeric) - Sampling sicakligi
      - `status` (text) - draft, ready, training
      - `document_count` (integer) - Egitim dokuman sayisi
      - `total_chars` (integer) - Toplam egitim karakter sayisi
      - `created_at`, `updated_at`

    - `saliytcs_model_documents`
      - `id` (uuid, PK)
      - `model_id` (uuid, FK to saliytcs_models)
      - `tenant_id` (uuid, FK to tenants)
      - `user_id` (uuid)
      - `title` (text) - Dokuman basligi
      - `content` (text) - Dokuman icerigi (metin)
      - `source_type` (text) - manual, json, csv, text, campaign
      - `metadata` (jsonb) - Ek veri (kampanya kodu vs.)
      - `created_at`

    - `saliytcs_model_analyses`
      - `id` (uuid, PK)
      - `model_id` (uuid, FK to saliytcs_models)
      - `tenant_id` (uuid, FK to tenants)
      - `user_id` (uuid)
      - `title` (text) - Analiz basligi
      - `input_text` (text) - Analiz edilen cagri metni
      - `analysis_result` (jsonb) - LLM analiz sonucu
      - `summary` (text) - Kisa ozet
      - `sentiment` (text) - positive, negative, neutral
      - `status` (text) - processing, completed, failed
      - `error_message` (text)
      - `provider_used` (text)
      - `created_at`

  2. Guvenlik
    - Tum tablolarda RLS etkin
    - Tenant izolasyonu: sadece kendi tenant'indaki kayitlara erisim
    - INSERT/UPDATE/DELETE: sadece kendi olusturdugu kayitlar icin
*/

CREATE TABLE IF NOT EXISTS saliytcs_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  description text DEFAULT '',
  system_prompt text DEFAULT '',
  provider text DEFAULT 'auto',
  model_identifier text DEFAULT '',
  temperature numeric(3,2) DEFAULT 0.3,
  status text DEFAULT 'draft',
  document_count integer DEFAULT 0,
  total_chars integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saliytcs_model_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES saliytcs_models(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  source_type text DEFAULT 'manual',
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saliytcs_model_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES saliytcs_models(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text DEFAULT '',
  input_text text NOT NULL DEFAULT '',
  analysis_result jsonb DEFAULT '{}'::jsonb,
  summary text DEFAULT '',
  sentiment text DEFAULT '',
  status text DEFAULT 'processing',
  error_message text DEFAULT '',
  provider_used text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saliytcs_models_tenant ON saliytcs_models(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_models_user ON saliytcs_models(user_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_model_documents_model ON saliytcs_model_documents(model_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_model_documents_tenant ON saliytcs_model_documents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_model_analyses_model ON saliytcs_model_analyses(model_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_model_analyses_tenant ON saliytcs_model_analyses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_saliytcs_model_analyses_user ON saliytcs_model_analyses(user_id);

ALTER TABLE saliytcs_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE saliytcs_model_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE saliytcs_model_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own tenant models"
  ON saliytcs_models FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users insert own models"
  ON saliytcs_models FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users update own models"
  ON saliytcs_models FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users delete own models"
  ON saliytcs_models FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users view own tenant model documents"
  ON saliytcs_model_documents FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users insert own model documents"
  ON saliytcs_model_documents FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users update own model documents"
  ON saliytcs_model_documents FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users delete own model documents"
  ON saliytcs_model_documents FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users view own tenant model analyses"
  ON saliytcs_model_analyses FOR SELECT
  TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users insert own model analyses"
  ON saliytcs_model_analyses FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    tenant_id IN (
      SELECT tenant_id FROM user_profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Users update own model analyses"
  ON saliytcs_model_analyses FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users delete own model analyses"
  ON saliytcs_model_analyses FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION update_saliytcs_model_stats()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE saliytcs_models
    SET document_count = document_count + 1,
        total_chars = total_chars + COALESCE(LENGTH(NEW.content), 0),
        updated_at = now()
    WHERE id = NEW.model_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE saliytcs_models
    SET document_count = GREATEST(document_count - 1, 0),
        total_chars = GREATEST(total_chars - COALESCE(LENGTH(OLD.content), 0), 0),
        updated_at = now()
    WHERE id = OLD.model_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS saliytcs_model_documents_stats_trigger ON saliytcs_model_documents;
CREATE TRIGGER saliytcs_model_documents_stats_trigger
AFTER INSERT OR DELETE ON saliytcs_model_documents
FOR EACH ROW EXECUTE FUNCTION update_saliytcs_model_stats();

CREATE OR REPLACE FUNCTION update_saliytcs_model_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS saliytcs_models_updated_at_trigger ON saliytcs_models;
CREATE TRIGGER saliytcs_models_updated_at_trigger
BEFORE UPDATE ON saliytcs_models
FOR EACH ROW EXECUTE FUNCTION update_saliytcs_model_updated_at();
