# 🎬 Elai.io API Setup Guide for Savatar

Bu rehber Elai.io API key'inizi sisteme nasıl ekleyeceğinizi gösterir.

## 📋 Önemli Bilgi

Savatar artık **Elai.io** kullanmaktadır (HeyGen yerine).

## 🔑 API Key Alma

1. **Elai.io hesabı oluşturun**: https://elai.io/
2. **Dashboard**'a gidin: https://app.elai.io/
3. **Settings** → **API** bölümüne tıklayın
4. **Generate API Key** butonuna tıklayın
5. API key'i kopyalayın

## 💾 Database'e Kaydetme

Supabase Dashboard'unuza gidin ve SQL Editor'de şu komutu çalıştırın:

### Adım 1: Column'u Oluştur (İlk Kez)

```sql
-- Add Elai.io API key column to tenants table
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS elai_api_key text;

-- Add comment for documentation
COMMENT ON COLUMN tenants.elai_api_key IS 'Elai.io API key for AI video generation';
```

### Adım 2: API Key'i Kaydet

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
-- Update all tenants
UPDATE tenants
SET elai_api_key = 'YOUR_ELAI_API_KEY_HERE';
```

## 🎯 Test Etme

1. **Login olun**
2. **Savatar → Create Video** sayfasına gidin
3. **Avatar seçin** (Emma, James, Sofia, Michael, Aisha, David, Yuki, Carlos)
4. **Voice seçin** (Emily, Michael, Charlotte, Oliver, Zeynep, Ahmet, Sofia, Marie)
5. **Script yazın** (örnek: "Merhaba, ben Emma. Size yardımcı olmak için buradayım.")
6. **Video formatı seçin** (16:9, 9:16, 1:1)
7. **Video Kaydet** butonuna tıklayın

### Beklenen Sonuç:

```
✅ Video kaydedildi! Videos sayfasından görüntüleyebilirsiniz.
```

Ardından **Savatar → Videos** sayfasında videonuzu göreceksiniz:
- Status: `draft` (kayıt edildi)

## 🔍 Sorun Giderme

### ❌ Hata: "Elai.io API key not configured"

**Çözüm:**
- Database'de API key'in eklendiğinden emin olun
- Tenant ID'nizin doğru olduğunu kontrol edin

**SQL ile kontrol:**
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
```

### ❌ Hata: "savatar_videos table does not exist"

**Çözüm:**
Migration dosyasını Supabase SQL Editor'da çalıştırın:

```sql
-- Copy and run the entire content from:
-- supabase/migrations/20251127000000_create_savatar_videos_table.sql
```

## 📊 Elai.io Dashboard

**API Settings:**
https://app.elai.io/settings/api

**Credit Balance:**
- Starter: Free trial credits
- Basic Plan: $29/month
- Advanced Plan: $99/month
- Enterprise: Custom pricing

**Video Library:**
https://app.elai.io/videos

## 🎨 Mevcut Avatarlar

Sistemde kullanılan Elai.io avatarları:

| Avatar Name | Gender | Style |
|-------------|--------|-------|
| Emma | Female | Professional |
| James | Male | Professional |
| Sofia | Female | Friendly |
| Michael | Male | Business |
| Aisha | Female | Friendly |
| David | Male | Business |
| Yuki | Female | Casual |
| Carlos | Male | Casual |

## 🎤 Mevcut Sesler

| Voice Name | Language | Accent | Gender |
|-----------|----------|--------|--------|
| Emily | en-US | American | Female |
| Michael | en-US | American | Male |
| Charlotte | en-GB | British | Female |
| Oliver | en-GB | British | Male |
| Zeynep | tr-TR | Turkish | Female |
| Ahmet | tr-TR | Turkish | Male |
| Sofia | es-ES | Spanish | Female |
| Marie | fr-FR | French | Female |

## 📐 Video Formatları

- **16:9 (Landscape)** - YouTube, Web siteler
- **9:16 (Portrait)** - TikTok, Instagram Stories
- **1:1 (Square)** - Social media posts

## 🚀 API Entegrasyonu (Gelecek Özellik)

Şu anda videolar `draft` statüsünde kaydediliyor. Gelecek güncellemeyle:

**Planned Features:**
- ✅ Elai.io API ile otomatik video oluşturma
- ✅ Video status tracking (rendering, completed, failed)
- ✅ Video preview ve download
- ✅ Bulk video generation
- ✅ Custom templates

**API Endpoints (Gelecek):**
- `POST /functions/v1/create-elai-video` - Video oluştur
- `GET /functions/v1/check-elai-video` - Video durumunu kontrol et
- `GET /functions/v1/list-elai-avatars` - Avatar listesi
- `GET /functions/v1/list-elai-voices` - Ses listesi

## 📞 Destek

**Elai.io Support:**
- Email: support@elai.io
- Docs: https://elai.io/docs
- API Docs: https://elai.io/getting-started-with-api/

**Savatar Support:**
- Contact your system administrator
- Check migration status in Supabase Dashboard

## ✨ Özellikler

✅ 8 professional AI avatarlar
✅ 8+ dil ve aksanlar (Türkçe dahil)
✅ 3 video formatı (16:9, 9:16, 1:1)
✅ Modern, responsive UI
✅ Database kayıt sistemi
✅ User-specific video management
✅ Tenant isolation (çoklu organizasyon)

## 🎉 Hazırsınız!

Artık Elai.io ile AI avatar videoları oluşturabilirsiniz! 🚀

## 🔄 HeyGen'den Geçiş

Eski HeyGen kullanıcıları için:

**Değişiklikler:**
- ❌ HeyGen API kaldırıldı
- ✅ Elai.io API eklendi
- ✅ Daha modern UI
- ✅ Daha fazla avatar seçeneği
- ✅ Daha fazla dil desteği

**Migration:**
```sql
-- Rename column (if HeyGen was used before)
ALTER TABLE tenants
  RENAME COLUMN heygen_api_key TO elai_api_key;
```

**Not:** Eski HeyGen videoları etkilenmez. Yeni videolar Elai.io ile oluşturulacak.
