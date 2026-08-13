# Data Analiz Sonuçları Servisleri Dokümantasyonu

## Genel Bakış
AnalysisResults sayfası, CV analiz sonuçlarını görüntüleyen, filtreleyerek listeleyen ve yöneten bir sistemdir.

---

## 1. Veritabanı Servisi (Supabase)

### Tablo: `candidate_analysis_results`

#### Veri Yapısı
```typescript
interface AnalysisResult {
  id: string;                      // Benzersiz kimlik
  user_id: string | null;          // Kullanıcı ID
  user_email: string;              // Kullanıcı e-posta
  tenant_id: string;               // Kiracı ID (multi-tenancy)
  cv_link: string;                 // CV linki
  aranan_pozisyon: string;         // Pozisyon
  etiket: string;                  // Etiket
  puan: number;                    // Skor (0-10)
  aday_yorumu: string;             // Aday yorumu
  turnover_olasiligi: string;      // Turnover olasılığı
  cagri_merkezi_deneyimi: string;  // Çağrı merkezi deneyimi
  kariyer_onerisi?: string;        // Kariyer önerisi
  statu: string;                   // "Uygun" veya "Uygun Değil"
  label?: CandidateLabel;          // Aday etiketi
  created_at: string;              // Oluşturma tarihi
}

type CandidateLabel =
  | 'mulakat_olumlu'    // Mülakat Olumlu
  | 'mulakat_olumsuz'   // Mülakat Olumsuz
  | 'onboarding'        // Onboarding
  | 'randevu'           // Randevu
  | null;
```

---

## 2. Veri Çekme Servisi

### `fetchResults()` Fonksiyonu

**Amaç:** Veritabanından kullanıcıya ait analiz sonuçlarını çeker.

**Güvenlik:**
- Normal kullanıcılar: Sadece kendi e-postalarına ait kayıtları görür
- Admin/Superadmin: Kendi tenant'ındaki tüm kayıtları görür

**Sorgu:**
```typescript
// Normal kullanıcı için
supabase
  .from('candidate_analysis_results')
  .select('*')
  .eq('user_email', user.email.toLowerCase())
  .order('created_at', { ascending: false });

// Admin/Superadmin için
supabase
  .from('candidate_analysis_results')
  .select('*')
  .eq('tenant_id', userProfile.tenant_id)
  .order('created_at', { ascending: false });
```

---

## 3. Realtime Subscription Servisi

### Canlı Veri Akışı

**Amaç:** Yeni analiz sonuçları oluşturulduğunda otomatik olarak sayfayı günceller.

**Çalışma Mantığı:**
```typescript
supabase
  .channel('analysis_results_channel')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'candidate_analysis_results',
  }, (payload) => {
    // Yeni kayıt geldiğinde otomatik eklenir
    const newResult = payload.new as AnalysisResult;

    // Güvenlik kontrolü
    if (
      userProfile?.role === 'admin' ||
      newResult.user_id === user.id ||
      newResult.user_email === user.email
    ) {
      setResults(prev => [newResult, ...prev]);
    }
  })
  .subscribe();
```

**Özellikler:**
- Gerçek zamanlı veri akışı
- Otomatik güvenlik filtreleme
- Sayfa yenilemeden güncelleme

---

## 4. Etiket Güncelleme Servisi

### `updateLabel()` Fonksiyonu

**Amaç:** Adaylara etiket atar (mülakat sonucu, randevu, onboarding vb.)

**Güvenlik:**
```typescript
let query = supabase
  .from('candidate_analysis_results')
  .update({ label })
  .eq('id', id);

// Normal kullanıcılar sadece kendi kayıtlarını güncelleyebilir
if (userProfile?.role !== 'admin' && userProfile?.role !== 'superadmin') {
  query = query.eq('user_email', user.email.toLowerCase());
} else {
  // Adminler kendi tenant'larındaki kayıtları güncelleyebilir
  query = query.eq('tenant_id', userProfile.tenant_id);
}
```

**Etiket Tipleri:**
- `mulakat_olumlu` - Yeşil badge (✓)
- `mulakat_olumsuz` - Kırmızı badge (✗)
- `onboarding` - Mavi badge (👥)
- `randevu` - Mor badge (📅)
- `null` - Etiket yok

---

## 5. Silme Servisleri

### `deleteResult()` - Tekil Silme

**Amaç:** Tek bir analiz kaydını siler.

**Güvenlik:**
```typescript
let query = supabase
  .from('candidate_analysis_results')
  .delete()
  .eq('id', id);

// Normal kullanıcılar sadece kendi kayıtlarını silebilir
if (userProfile?.role !== 'admin' && userProfile?.role !== 'superadmin') {
  query = query.eq('user_email', user.email.toLowerCase());
} else {
  // Adminler kendi tenant'larındaki kayıtları silebilir
  query = query.eq('tenant_id', userProfile.tenant_id);
}
```

### `bulkDelete()` - Toplu Silme

**Amaç:** Birden fazla seçili kaydı toplu olarak siler.

**Özellikler:**
- Çoklu seçim desteği
- Onay diyalogu
- Güvenlik filtreleme
- İşlem sonrası liste güncelleme

---

## 6. Test Servisi

### `testFlowiseApi()` Fonksiyonu

**Amaç:** Flowise webhook sisteminin çalışıp çalışmadığını test eder.

**Endpoint:**
```
POST {SUPABASE_URL}/functions/v1/test-flowise
```

**Request:**
```json
{
  "question": "CV analiz test isteği"
}
```

**Response Status:**
- `online` - Webhook çalışıyor (yeşil)
- `offline` - Webhook çalışmıyor (kırmızı)

---

## 7. Export Servisleri

### Excel Export - `exportToExcel()`

**Kütüphane:** `xlsx`

**Özellikler:**
- Filtrelenmiş sonuçları export eder
- Türkçe/İngilizce sütun başlıkları
- Otomatik sütun genişlikleri
- Dosya adı: `analiz-sonuclari-{tarih}.xlsx`

### PDF Export - `exportToPdf()`

**Kütüphane:** `jspdf` + `jspdf-autotable`

**Özellikler:**
- Profesyonel tablo formatı
- Başlık ve tarih bilgisi
- Grid tema
- Otomatik sayfa genişliği
- Dosya adı: `analiz-raporu-{tarih}.pdf`

---

## 8. Filtreleme Servisleri

### Platform Filtreleme

**Desteklenen Platformlar:**
- `kariyer.net` - Turuncu badge
- `secretcv` - Mor badge
- `other` - Diğer platformlar

**Algılama:**
```typescript
const getCVPlatform = (cvLink: string) => {
  if (cvLink.toLowerCase().includes('kariyer.net')) return 'kariyer.net';
  if (cvLink.toLowerCase().includes('secretcv')) return 'secretcv';
  return 'other';
};
```

### Tarih Filtreleme

**Seçenekler:**
- `all` - Tüm zamanlar
- `today` - Bugün
- `week` - Son 7 gün
- `month` - Son 30 gün

### Durum Filtreleme

**Seçenekler:**
- `all` - Tümü
- `Uygun` - Uygun adaylar (yeşil)
- `Uygun Değil` - Uygun olmayan adaylar (kırmızı)

---

## 9. Sayfalama Servisi

**Özellikler:**
- Sayfa başına 10 kayıt
- Önceki/Sonraki navigasyon
- Akıllı sayfa numarası gösterimi (1 ... 5 6 7 ... 10)
- Smooth scroll yukarı

**Fonksiyonlar:**
- `goToPage(page)` - Belirli sayfaya git
- `goToPreviousPage()` - Önceki sayfa
- `goToNextPage()` - Sonraki sayfa

---

## 10. Güvenlik Mimarisi

### Row Level Security (RLS)

**Prensip:** Multi-tenant izolasyon

**Kurallar:**
1. **Normal Kullanıcılar:**
   - Sadece kendi e-postalarına ait kayıtları görür/düzenler/siler

2. **Admin:**
   - Kendi tenant'ındaki tüm kayıtları görür/düzenler/siler
   - Diğer tenant'ların verilerine erişemez

3. **Superadmin:**
   - Kendi tenant'ındaki tüm kayıtları görür/düzenler/siler
   - Sistem genelinde yetki (tenant bağımsız)

### Veri Akışı Güvenliği

```
1. Kullanıcı → Frontend
2. Frontend → Supabase Client (Auth Token)
3. Supabase → RLS Policy Check
4. RLS Policy → Email/Tenant Check
5. Database → Filtered Data
6. Frontend → Render
```

---

## Kullanılan Teknolojiler

- **Frontend:** React + TypeScript
- **Database:** Supabase (PostgreSQL)
- **Realtime:** Supabase Realtime
- **Auth:** Supabase Auth
- **Export:** jsPDF, xlsx
- **UI:** Tailwind CSS, Lucide Icons
