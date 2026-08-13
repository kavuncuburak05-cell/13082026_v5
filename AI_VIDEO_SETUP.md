# AI Destekli Video İçerik Üreticisi - Kurulum

AI destekli video içerik üreticisi artık hazır! Şimdi OpenAI ile otomatik sahne scriptleri oluşturabilirsiniz.

## Nasıl Çalışır?

1. **Prompt giriyorsunuz** - Ne hakkında video istediğinizi yazın
2. **AI sahne oluşturuyor** - OpenAI sizin için 3-8 sahne ve her sahnenin profesyonel script'ini hazırlıyor
3. **Otomatik video oluşturuluyor** - Her sahne için AI avatarlar konuşuyor

## Kurulum Adımları

### 1. OpenAI API Key Alın

1. https://platform.openai.com/api-keys adresine gidin
2. Yeni API key oluşturun
3. API key'i kopyalayın

### 2. API Key'leri Kaydedin

1. Savatar Dashboard'a gidin
2. Sol menüden **Ayarlar** bölümüne tıklayın
3. **OpenAI API Key** alanına key'inizi yapıştırın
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
5. AI sizin için profesyonel sahneler oluşturacak!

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

## Özellikler

- **Akıllı Sahne Bölme**: AI prompt'unuzu analiz eder ve 3-8 sahneye böler
- **Profesyonel Scriptler**: Her sahne için doğal ve akıcı konuşma metinleri
- **Çoklu Dil Desteği**: Türkçe ve İngilizce içerik üretimi
- **Otomatik Optimizasyon**: Her sahne 20-40 kelime arası optimize edilir

## Teknik Detaylar

- **Model**: GPT-4o-mini (hızlı ve ekonomik)
- **Maliyet**: ~$0.01-0.03 per video (prompt uzunluğuna göre)
- **İşlem Süresi**: 2-5 saniye
- **Sahne Limiti**: 3-8 sahne

## Sorun Giderme

### "OpenAI API key not configured" Hatası
- Ayarlar sayfasından OpenAI API key'inizi kaydettiğinizden emin olun
- API key'in geçerli olduğunu kontrol edin

### "Colossyan API key not configured" Hatası
- Ayarlar sayfasından Colossyan API key'inizi de kaydetmeniz gerekiyor

### Sahneler Oluşturulmadı
- Console'da detaylı logları kontrol edin
- Prompt'unuzun yeterince uzun olduğundan emin olun (minimum 50 karakter)

## İletişim

Sorun yaşarsanız veya yeni özellik önerileri için lütfen bizimle iletişime geçin.
