# 🚀 Savatar Migration Instructions - HeyGen → Elai.io

## ⚠️ ÖNEMLİ: 2 Migration Gerekiyor!

Savatar'ın çalışması için **2 adet SQL migration** uygulamanız gerekiyor:

### 1️⃣ savatar_videos Tablosu (ZORUNLU)
### 2️⃣ Elai.io API Key Column (ZORUNLU)

---

## 📋 Migration 1: savatar_videos Tablosu Oluştur

### Neden Gerekli?
`savatar_videos` tablosu yoksa video kaydedemezsiniz. 404 hatası alırsınız.

### Nasıl Yapılır?

1. **Supabase Dashboard**'a git
2. **SQL Editor**'ı aç
3. **New Query** tıkla
4. Aşağıdaki SQL'i kopyala-yapıştır:

```sql
-- Create savatar_videos table
CREATE TABLE IF NOT EXISTS savatar_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  video_title text NOT NULL,
  avatar_id text NOT NULL,
  avatar_name text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  script text NOT NULL,
  quality text NOT NULL DEFAULT 'HD',
  background text DEFAULT 'gradient-blue',
  video_url text,
  thumbnail_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processing', 'completed', 'failed')),
  duration integer DEFAULT 0,
  file_size bigint,
  error_message text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_savatar_videos_tenant_id ON savatar_videos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_user_id ON savatar_videos(user_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_status ON savatar_videos(status);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_created_at ON savatar_videos(created_at DESC);

-- Enable RLS
ALTER TABLE savatar_videos ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own videos
CREATE POLICY "Users can view own videos"
  ON savatar_videos
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own videos
CREATE POLICY "Users can create own videos"
  ON savatar_videos
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own videos
CREATE POLICY "Users can update own videos"
  ON savatar_videos
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own videos
CREATE POLICY "Users can delete own videos"
  ON savatar_videos
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Admins can view all videos in their tenant
CREATE POLICY "Admins can view tenant videos"
  ON savatar_videos
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.tenant_id = savatar_videos.tenant_id
      AND user_profiles.role IN ('admin', 'superadmin')
    )
  );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_savatar_videos_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
DROP TRIGGER IF EXISTS update_savatar_videos_updated_at_trigger ON savatar_videos;
CREATE TRIGGER update_savatar_videos_updated_at_trigger
  BEFORE UPDATE ON savatar_videos
  FOR EACH ROW
  EXECUTE FUNCTION update_savatar_videos_updated_at();
```

5. **Run** tıkla (Ctrl+Enter)
6. ✅ "Success. No rows returned" göreceksin

---

## 📋 Migration 2: Elai.io API Key Column Ekle

### Neden Gerekli?
Elai.io API key'inizi saklamak için `elai_api_key` column'u gerekli.

### Nasıl Yapılır?

1. **Supabase Dashboard**'da **SQL Editor**'da yeni query
2. Aşağıdaki SQL'i kopyala-yapıştır:

```sql
-- Add Elai.io API key column to tenants table
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS elai_api_key text;

-- Add comment for documentation
COMMENT ON COLUMN tenants.elai_api_key IS 'Elai.io API key for AI video generation';
```

3. **Run** tıkla
4. ✅ "Success. No rows returned" göreceksin

---

## 🔑 Adım 3: Elai.io API Key Kaydet

API key'inizi aldıktan sonra (https://app.elai.io/settings/api):

```sql
-- Update your tenant with Elai.io API key
UPDATE tenants
SET elai_api_key = 'YOUR_ELAI_API_KEY_HERE'
WHERE id = (
  SELECT tenant_id
  FROM user_profiles
  WHERE id = auth.uid()
);
```

**VEYA** tüm tenant'lar için:

```sql
UPDATE tenants
SET elai_api_key = 'YOUR_ELAI_API_KEY_HERE';
```

---

## ✅ Doğrulama

### Tablo oluşturuldu mu?

```sql
-- Check if savatar_videos table exists
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'savatar_videos'
);
-- Should return: true
```

### Column eklendi mi?

```sql
-- Check if elai_api_key column exists
SELECT EXISTS (
  SELECT FROM information_schema.columns
  WHERE table_name = 'tenants'
  AND column_name = 'elai_api_key'
);
-- Should return: true
```

### API key kaydedildi mi?

```sql
SELECT
  t.id,
  t.tenant_name,
  CASE
    WHEN t.elai_api_key IS NOT NULL
    THEN '✅ API Key Set'
    ELSE '❌ No API Key'
  END as status
FROM tenants t
JOIN user_profiles up ON t.id = up.tenant_id
WHERE up.id = auth.uid();
-- Should return: ✅ API Key Set
```

---

## 🎉 Test Et!

Migration'ları uyguladıktan sonra:

1. **Browser'ı yenile** (Ctrl+F5)
2. **Login ol**
3. **Savatar → Create Video** sayfasına git
4. **Avatar seç** (Emma, James, Sofia, vs.)
5. **Voice seç** (Emily, Michael, Zeynep, vs.)
6. **Script yaz**
7. **Video formatı seç** (16:9, 9:16, 1:1)
8. **Video Kaydet** tıkla

### Beklenen Sonuç:

```
✅ Video kaydedildi! Videos sayfasından görüntüleyebilirsiniz.
```

Ardından **Savatar → Videos** sayfasında videonuzu göreceksin!

---

## 🔄 HeyGen'den Geçiş Yapıyorsanız

Eğer daha önce HeyGen kullanıyordunuz:

```sql
-- Option A: Rename existing column
ALTER TABLE tenants
  RENAME COLUMN heygen_api_key TO elai_api_key;

-- Option B: Drop old, add new (data loss!)
ALTER TABLE tenants
  DROP COLUMN IF EXISTS heygen_api_key;

ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS elai_api_key text;
```

---

## 📁 Dosya Referansları

- **Migration 1 Kaynak**: `supabase/migrations/20251127000000_create_savatar_videos_table.sql`
- **Setup Guide**: `ELAI_SETUP.md`
- **API Info**: `ELAI_API_INFO.md`

---

## 🚨 Yaygın Hatalar

### ❌ "Could not find the table 'public.savatar_videos'"

**Çözüm:** Migration 1'i uygula

### ❌ "column elai_api_key does not exist"

**Çözüm:** Migration 2'yi uygula

### ❌ "null value in column tenant_id"

**Çözüm:** User profile'ınızda tenant_id eksik. Admin panel kontrol edin.

---

## 📞 Destek

Sorun mu yaşıyorsunuz?

1. Supabase Dashboard → Database → Tables
2. `savatar_videos` tablosunu kontrol edin
3. `tenants` tablosunda `elai_api_key` column'unu kontrol edin
4. SQL Editor'da validation query'lerini çalıştırın

---

**Status:** ⚠️ 2 Migration Bekleniyor
**Impact:** Savatar çalışmaz (video kaydedemez)
**Priority:** 🔥 Critical
**Time:** ⏱️ 5 dakika

Hadi başlayalım! 🚀
