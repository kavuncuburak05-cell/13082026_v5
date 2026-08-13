# Google Gemini ile AI Destekli Video İçerik Üreticisi

AI destekli video içerik üreticisi artık Google Gemini ile çalışıyor! Otomatik sahne scriptleri oluşturabilirsiniz.

## Nasıl Çalışır?

1. **Prompt giriyorsunuz** - Ne hakkında video istediğinizi yazın
2. **Gemini AI sahne oluşturuyor** - Google Gemini sizin için 3-8 sahne ve her sahnenin profesyonel script'ini hazırlıyor
3. **Otomatik video oluşturuluyor** - Her sahne için AI avatarlar konuşuyor

## Kurulum Adımları

### 1. Google Gemini API Key Alın

1. https://aistudio.google.com/app/apikey adresine gidin
2. "Create API Key" butonuna tıklayın
3. API key'i kopyalayın

### 2. API Key'leri Kaydedin

1. Savatar Dashboard'a gidin
2. Sol menüden **Ayarlar** bölümüne tıklayın
3. **Google Gemini API Key** alanına key'inizi yapıştırın
4. **Colossyan API Key** alanına da Colossyan key'inizi girin
5. **Kaydet** butonuna tıklayın

### 3. AI Video Oluşturun

1. **Video Studio**'ya gidin
2. **AI Content Generator** butonuna tıklayın
3. Prompt'unuzu girin, örneğin:

```
"Yeni ürünümüzü tanıtan bir video. Ürün özellikleri, avantajları ve fiyatlandırma hakkında bilgi ver."
```

4. **Generate** butonuna tıklayın
5. Gemini AI sizin için profesyonel sahneler oluşturacak!

## Örnek Promptlar

### Ürün Tanıtımı
```
"Premium kahve makinemizi tanıtan bir video hazırla. Özellikleri, kullanım kolaylığı ve müşteri memnuniyeti hakkında bilgi ver."
```

### Eğitim İçeriği
```
"Python programlama dilinin temellerini anlatan bir eğitim videosu. Değişkenler, döngüler ve fonksiyonları açıkla."
```

### Müşteri Hizmetleri
```
"Müşterilerimize hoş geldin videosu. Şirketimiz, ürünlerimiz ve destek hizmetlerimiz hakkında bilgi ver."
```

### Satış Sunumu
```
"Yeni CRM yazılımımızın avantajlarını anlatan bir satış sunumu. Zaman tasarrufu, kolay kullanım ve raporlama özelliklerini vurgula."
```

## Özellikler

- **Akıllı Sahne Bölme**: Gemini AI prompt'unuzu analiz eder ve 3-8 sahneye böler
- **Profesyonel Scriptler**: Her sahne için doğal ve akıcı konuşma metinleri
- **Çoklu Dil Desteği**: Türkçe ve İngilizce içerik üretimi
- **Otomatik Optimizasyon**: Her sahne 20-40 kelime arası optimize edilir
- **JSON Schema Validation**: Gemini'nin yanıtları otomatik olarak doğru formatta gelir

## Teknik Detaylar

- **Model**: Gemini 1.5 Flash (hızlı ve ekonomik)
- **Maliyet**: Ücretsiz kotada 15 request/dakika, ücretli planda çok daha yüksek
- **İşlem Süresi**: 1-3 saniye
- **Sahne Limiti**: 3-8 sahne
- **Context Window**: 1 million tokens (OpenAI'dan çok daha büyük)

## Gemini vs OpenAI Karşılaştırması

| Özellik | Google Gemini | OpenAI |
|---------|--------------|--------|
| Ücretsiz Kota | ✅ Var | ❌ Yok |
| Fiyat | Daha ekonomik | Daha pahalı |
| Hız | Çok hızlı | Hızlı |
| Context | 1M tokens | 128K tokens |
| JSON Mode | ✅ Native | ✅ Response format |

## Sorun Giderme

### "Google Gemini API key not configured" Hatası
- Ayarlar sayfasından Gemini API key'inizi kaydettiğinizden emin olun
- API key'in geçerli olduğunu kontrol edin
- https://aistudio.google.com/app/apikey adresinden yeni key oluşturun

### "Colossyan API key not configured" Hatası
- Ayarlar sayfasından Colossyan API key'inizi de kaydetmeniz gerekiyor

### Sahneler Oluşturulmadı
- Console'da detaylı logları kontrol edin
- Prompt'unuzun yeterince uzun olduğundan emin olun (minimum 50 karakter)
- Gemini API limitinizi aşmış olabilirsiniz (ücretsiz: 15 req/dk)

### API Rate Limit Hatası
- Ücretsiz kotada 15 request/dakika limiti var
- Birkaç saniye bekleyip tekrar deneyin
- Ücretli plana geçerek limiti artırabilirsiniz

## Gemini API Limitleri

### Ücretsiz Tier
- 15 requests per minute (RPM)
- 1 million requests per day
- 4 million tokens per minute

### Ücretli Tier
- 1000+ requests per minute
- Unlimited daily requests
- Çok daha yüksek token limitleri

## İpuçları

1. **Net Promptlar Yazın**: Ne istediğinizi açık ve net belirtin
2. **Detay Verin**: Hangi konular hakkında konuşulmasını istiyorsanız belirtin
3. **Dil Belirtin**: "Türkçe bir video" veya "English video" gibi dil tercihinizi ekleyin
4. **Ton Belirtin**: "Profesyonel", "samimi", "eğitici" gibi ton tercihleri ekleyin

## İletişim

Sorun yaşarsanız veya yeni özellik önerileri için lütfen bizimle iletişime geçin.
