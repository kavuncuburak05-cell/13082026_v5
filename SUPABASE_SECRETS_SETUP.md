# ⚠️ FLOWISE API KEY KURULUM TALİMATI

## 📌 ÖNEMLİ: Her Tenant Kendi API Key'ini Kullanır!

Sistem **multi-tenant** yapıdadır. Her tenant kendi Flowise API key'ini kullanır.

**Global Supabase secret gerekmez!** Her tenant'ın kendi database kaydında API key'i saklanır.

---

## 🔐 Tenant'a Flowise API Key Ekleme

### Yöntem 1: Admin Panel'den (Önerilen)

1. Admin hesabıyla giriş yapın
2. **Tenant Management** sayfasına gidin
3. İlgili tenant'ı seçin
4. **Flowise API Key** alanına key'i girin:
   ```
   Ujy8pRX5N7qwe1wz98XljXtTXTVMWEbugfn2zq-0mZY
   ```
5. **Save** butonuna tıklayın

### Yöntem 2: Supabase Dashboard'dan (Manuel)

1. https://supabase.com/dashboard/project/kesyjevgosbeixazakbw/editor adresine gidin
2. **tenants** tablosunu açın
3. İlgili tenant satırını bulun
4. **flowise_api_key** kolonuna key'i girin:
   ```
   Ujy8pRX5N7qwe1wz98XljXtTXTVMWEbugfn2zq-0mZY
   ```
5. Değişikliği kaydedin

---

## ✅ Yapılan İyileştirmeler

### 🏢 Multi-Tenant API Key Sistemi
- **Her tenant kendi API key'ini kullanır**
- **Tenant izolasyonu** - Bir tenant'ın key'i diğerini etkilemez
- **Dinamik key yönetimi** - Admin panel'den kolayca değiştirilebilir
- **Global secret gerekmez** - Her key database'de saklanır

### 🛠️ Edge Function Optimizasyonları
- **30 saniye timeout** (büyük dosyalar için)
- **10MB dosya boyutu limiti**
- **Graceful timeout handling**
- **Tenant-specific API key fetching**

### 🎯 Frontend İyileştirmeleri
- **Akıllı hata yönetimi** - TIMEOUT ve WORKER_LIMIT hatalarında polling devam eder
- **Arka plan işleme** - Timeout olsa bile Flowise işlemi devam edebilir
- **Polling mekanizması** - Sonuçlar hazır olduğunda otomatik algılar
- **Tenant ID otomatik gönderiliyor**

---

## 🧪 Test

API key ekledikten sonra:
1. İlgili tenant kullanıcısıyla giriş yapın
2. **Analizi Başlat** sayfasına gidin
3. Excel dosyası yükleyin (max 10MB)
4. Loading modal açılacak ve polling başlayacak
5. Flowise işlemi tamamlandığında sonuçlar otomatik gösterilecek

---

## 🔍 Sorun Giderme

### "Flowise API key not configured for this tenant" Hatası
✅ **Çözüm:** Tenant'a API key eklenmemiş
- Admin panel'den veya database'den tenant'a `flowise_api_key` ekleyin

### "Tenant ID required" Hatası
✅ **Çözüm:** Kullanıcı profili eksik
- Kullanıcının `user_profiles` tablosunda `tenant_id` değeri olmalı

### "Tenant not found" Hatası
✅ **Çözüm:** Tenant database'de yok
- `tenants` tablosuna kayıt ekleyin veya mevcut tenant ID'sini kontrol edin

### "WORKER_LIMIT" veya "TIMEOUT" Hatası
✅ **Normal:** Polling devam eder, işlem tamamlanır
- Bu hatalar artık graceful handle ediliyor

### "File size exceeds limit" Hatası
✅ **Çözüm:** Dosya 10MB'dan büyük
- Daha küçük dosya yükleyin

---

## 📋 Teknik Detaylar

### Edge Function Akışı
1. Frontend'den `X-Tenant-Id` header'ı gönderilir
2. Edge function tenant ID'yi alır
3. Database'den tenant'ın `flowise_api_key`'ini çeker
4. Bu key ile Flowise API'ye request yapar

### Database Şeması
```sql
-- tenants tablosu
CREATE TABLE tenants (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  flowise_api_key text,  -- Her tenant'ın kendi key'i
  ...
);
```

---

**NOT:** Artık **global Supabase secret gerekmez**. Her tenant kendi API key'ini database'de saklar!
