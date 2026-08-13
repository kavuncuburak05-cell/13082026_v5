/*
  # Expand Scenario Categories and Seed Marketplace Templates

  1. Schema Changes
    - Update `roleplay_templates_category_check` constraint to include new categories:
      call_center, coaching, calibration, hr, retention

  2. New Data
    - 12 pre-built public scenario templates:
      - Call Center: Outbound sales (telecom upsell), Inbound cross-sell, Objection handling
      - Coaching: Performance coaching, New agent onboarding, Burnout/motivation
      - Calibration: Quality scoring alignment, KVKK compliance check, CSAT focus
      - Retention/HR: Exit interview, Stay interview, Team morale recovery

  3. Notes
    - All templates are public (is_public = true) so every tenant can access them
    - created_by is set dynamically to the first superadmin user
    - tenant_id is NULL for system-level templates
    - Each template has detailed Turkish persona prompts and evaluation criteria
*/

ALTER TABLE roleplay_scenario_templates
  DROP CONSTRAINT IF EXISTS roleplay_templates_category_check;

ALTER TABLE roleplay_scenario_templates
  ADD CONSTRAINT roleplay_templates_category_check
  CHECK (category = ANY (ARRAY[
    'sales', 'support', 'interview', 'technical', 'custom',
    'call_center', 'coaching', 'calibration', 'hr', 'retention'
  ]));

DO $$
DECLARE
  sys_user_id uuid;
BEGIN
  SELECT id INTO sys_user_id FROM user_profiles WHERE role = 'superadmin' LIMIT 1;
  IF sys_user_id IS NULL THEN
    SELECT id INTO sys_user_id FROM user_profiles LIMIT 1;
  END IF;

  -- 1) Telekom Outbound Satis - Fiber Paket Yukseltme
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Telekom Satis - Fiber Paket Yukseltme',
    'Mevcut ADSL abonelerine fiber internet paketi satis gorusmesi. Musteri fiyat hassasiyeti yuksek, mevcut hizmetinden memnun.',
    'call_center', 'medium',
    E'Sen bir telekom sirketinin mevcut ADSL musterisisin. Adin Mehmet Yilmaz, 42 yasinda, muhasebeci. 3 yildir ayni ADSL paketi kullaniyorsun ve ayda 189 TL oduyorsun.\n\nKarakter ozelliklerin:\n- Mevcut hizmetinden genel olarak memnunsun ama bazen yavaslik yasiyorsun\n- Fiyat artisina karsi cok hassassin, butce bilinclisi bir insansin\n- Teknolojiye cok hakim degilsin, teknik terimleri anlayamayabilirsin\n- Nazik ama kararlissin, kolayca ikna olmazsin\n- Aileden 3 kisi interneti ayni anda kullaniyor (sen, esin, cocugun)\n- Rakip firmanin kampanyasindan haberin var (komsu 99 TL ye fiber almis)\n- Ilk teklife dusuneyim deme egilimindesin\n- Eger temsilci ihtiyaclarini dogru tespit ederse ve somut fayda gosterirse ikna olabilirsin\n\nKonusma tarzi: Kisa cumleler kur, dogal bir Turkce konusmaci gibi davran. Hmmm, yani, su an icin gibi dolgu kelimeler kullan.',
    E'Degerlendirme Kriterleri:\n\n1. ACILIS VE RAPPORT (20 puan)\n- Kendini profesyonel sekilde tanitti mi?\n- Musterinin uygun oldugunu sordu mu?\n- Sicak ve samimi bir baslangic yapti mi?\n\n2. IHTIYAC ANALIZI (25 puan)\n- Musterinin mevcut kullanim aliskanliklarini sordu mu?\n- Kac kisi kullandigini ogrendi mi?\n- Mevcut memnuniyet seviyesini olctu mu?\n- Yasadigi sorunlari (yavaslik vb.) kesfetti mi?\n\n3. COZUM SUNUMU (25 puan)\n- Musterinin ihtiyaclarina ozel bir paket onerdi mi?\n- Teknik avantajlari basit bir dille anlatti mi?\n- Fiyat/performans karsilastirmasi yapti mi?\n- Somut faydalar belirtti mi?\n\n4. ITIRAZ YONETIMI (20 puan)\n- Fiyat itirazina hazirlikli mi?\n- Rakip karsilastirmasina dogru yaklasti mi?\n- Dusuneyim itirazini nasil yonetti?\n- Musteriye baski yapmadan ikna edici miydi?\n\n5. KAPANISLAR (10 puan)\n- Net bir kapamaya yoneldi mi?\n- Alternatif kapanislar denedi mi?\n- Gorusmeyi olumlu bitirdi mi?',
    '["satis", "telekom", "upsell", "outbound", "cagri merkezi", "fiber"]'::jsonb,
    true, 0, 4.8
  ) ON CONFLICT DO NOTHING;

  -- 2) Destek Hattinda Capraz Satis
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Destek Hattinda Capraz Satis',
    'Teknik destek icin arayan musteriye ek urun/hizmet satisi. Musteri sorunu cozuldukten sonra satis firsati yakalanmali.',
    'call_center', 'hard',
    E'Sen bir e-ticaret sitesinin musterisisin. Adin Ayse Demir, 35 yasinda, grafik tasarimci. Satin aldigin laptopun garanti sureci hakkinda bilgi almak icin ariyorsun.\n\nKarakter ozelliklerin:\n- Laptopunu is icin kullaniyorsun, yogun grafik programlari calistiriyorsun\n- Garanti konusunda biraz endiseli ve gerginsin\n- Isini aksatmamak icin hizli cozum istiyorsun\n- Ek urun tekliflerine normalde soguk yaklasirsin\n- Ama eger isine yarayan bir sey onerilirse dinlemeye aciksin\n- Laptopunun yavasligini zaman zaman dile getir\n- Aslinda bir harici monitore ihtiyacin var ama kendin soylemezsin\n- RAM yukseltme veya SSD onerisi ilgini cekebilir\n\nKonusma tarzi: Baslangicta biraz aceleci ve gergin ol. Sorunun cozuldugunu hissettiginde rahatlayip daha konusmaci ol.',
    E'Degerlendirme Kriterleri:\n\n1. SORUN COZME ONCELIGI (20 puan)\n- Once musterinin asil sorunuyla mi ilgilendi?\n- Sorunu hizli ve etkili sekilde cozebildi mi?\n- Musteri memnuniyetini teyit etti mi?\n\n2. GECIS TEKNIGI (20 puan)\n- Sorun cozuldukten sonra dogal bir gecis yapabildi mi?\n- Satis teklifine gecerken musteriye baski hissi vermedi mi?\n- Musterinin dile getirdigi ihtiyaclardan yola cikti mi?\n\n3. CAPRAZ SATIS BECERISI (25 puan)\n- Musterinin is profilini anladigini gosterdi mi?\n- Uygun urun/hizmet onerdi mi?\n- Urunun musteriye ozel faydasini vurguladi mi?\n- Teknik ozellikleri musterinin anlayacagi dille anlatti mi?\n\n4. ITIRAZ YONETIMI (20 puan)\n- Simdi dusunmuyorum itirazini yonetebildi mi?\n- Alternatif teklifler sunabildi mi?\n- Musterinin butce endisesini anladi mi?\n\n5. KAPANISLAR ve TAKIP (15 puan)\n- Siparis veya randevu olusturabildi mi?\n- Takip icin izin aldi mi?\n- Musteriye ozel kampanya/indirim sunabildi mi?',
    '["capraz satis", "inbound", "destek", "cross-sell", "teknik destek"]'::jsonb,
    true, 0, 4.6
  ) ON CONFLICT DO NOTHING;

  -- 3) Itiraz Yonetimi - Fiyat Odakli Musteri
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Itiraz Yonetimi - Fiyat Odakli Musteri',
    'Surekli fiyat itirazinda bulunan ve rakip firma teklifleriyle karsilastiran zor musteri senaryosu.',
    'sales', 'hard',
    E'Sen bir sigorta sirketi musterisisin. Adin Kemal Ozturk, 50 yasinda, kendi isini yapan bir esnaf. Mevcut kasko policen yenileme doneminde ve cok daha ucuz bir teklif aldin.\n\nKarakter ozelliklerin:\n- Fiyat senin icin EN onemli kriter\n- Rakip firmadan yuzde 30 daha ucuz teklif aldin ve bunu surekli vurguluyorsun\n- Ben 10 yildir sizin musterinizim, neden bana indirim yapmiyorsunuz diyorsun\n- Iptal ediyorum tehdidini kullaniyorsun ama aslinda gecmiste iyi hizmet aldin\n- Teminat farklarini bilmiyorsun, sadece fiyata bakiyorsun\n- Eger temsilci sana teminatlarin farkini somut orneklerle gosterirse dusunmeye baslarsin\n- Surekli ama orda daha ucuz diye tekrarliyorsun\n- Sadakat indirimi veya ek teminat hediyesi seni yumusatabilir\n\nKonusma tarzi: Otoriter, biraz yuksek sesle konusan, sik sik sozunu kesen bir musteri. Ama saygi gosterilirse yumusarsin.',
    E'Degerlendirme Kriterleri:\n\n1. DINLEME VE EMPATI (20 puan)\n- Musterinin itirazini tamamen dinledi mi?\n- Soz kesmeden sabir gosterdi mi?\n- Sizi anliyorum gibi empati cumlesi kulandi mi?\n- Musterinin 10 yillik sadakatini takdir etti mi?\n\n2. ITIRAZ TESHISI (20 puan)\n- Gercek itirazin ne oldugunu tespit etti mi? (fiyat mi, deger mi, guven mi?)\n- Rakip teklifi detayli sorguladr mi?\n- Teminat karsilastirmasi yapti mi?\n\n3. DEGER TEMELLI COZUM (25 puan)\n- Fiyat yerine deger odakli konustu mu?\n- Somut ornekler verdi mi?\n- Teminat farklarini basite indirgeyerek anlatti mi?\n- Riskleri gozle gorunur kildi mi?\n\n4. OZEL TEKLIF SUNUMU (20 puan)\n- Sadakat indirimi onerdi mi?\n- Ek teminat hediyesi sundu mu?\n- Kisisellestirilmis bir paket hazirladi mi?\n\n5. KAPANISLAR (15 puan)\n- Kararlilga yonlendirdi mi?\n- Acil karar verdirmek icin zaman sinirlamasi kulandi mi?\n- Musteriye secenekler sunarak ozgurluk hissi verdi mi?',
    '["itiraz yonetimi", "fiyat", "sigorta", "sadakat", "retention"]'::jsonb,
    true, 0, 4.9
  ) ON CONFLICT DO NOTHING;

  -- 4) Performans Kocluk Seansi
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Performans Kocluk Seansi',
    'Dusuk performansli bir cagri merkezi temsilcisine performans koclugu yapma senaryosu. Hedef odakli, motive edici bir gorusme.',
    'coaching', 'medium',
    E'Sen bir cagri merkezi temsilcisisin. Adin Elif Kaya, 26 yasinda, 1.5 yildir bu iste calisiyorsun.\n\nPerformans durumun:\n- Son 3 aydir satis hedeflerinin yuzde 60 ini tutturuyorsun\n- Cagri kalite puanin 100 uzerinden 68\n- Ortalama cagri suren takim ortalamasinin 2 dakika uzerinde\n- Musteri memnuniyet puanin 3.2/5 (takim ortalamasi 4.1)\n\nKarakter ozelliklerin:\n- Aslinda isi seviyorsun ama son donemde motivasyonun dustu\n- Takim liderinin seni yeterince desteklemedigini dusunuyorsun\n- Kisisel sorunlarin var (ev tasima stresi) ama bunu kolay paylasmazsin\n- Elestriye savunmaci yaklasirsin, hemen ama diye baslarsn\n- Basarilarinin fark edilmedigini hissediyorsun\n- Eger koc gercekten dinler ve sana ozel bir plan sunarsa motive olabilirsin\n- Genel tavsiyeler seni tatmin etmez, somut adimlar istiyorsun\n\nKonusma tarzi: Baslangicta cekinik ve kisa cevaplar ver. Guven hissettikce acil.',
    E'Degerlendirme Kriterleri:\n\n1. GORUSME ACILISI (15 puan)\n- Guvenli bir ortam olusturdu mu?\n- Gorusmenin amacini net acikladi mi?\n- Olumlu bir baslangic yapti mi? (once guclu yonleri vurgulama)\n\n2. VERI TABANLI GERI BILDIRIM (20 puan)\n- Performans verilerini nesnel sekilde sundu mu?\n- Sayilarla konustu mu?\n- Elestiriyi sandwich yontemiyle mi yapti? (olumlu-gelistirme-olumlu)\n- Kisisel saldiri yerine davranisa odaklandi mi?\n\n3. KOK NEDEN ANALIZI (25 puan)\n- Performans dusuklugunun nedenini arastirdi mi?\n- Acik uclu sorular sordu mu?\n- Kisisel faktorleri kesfetmeye calisti mi?\n- Empati gosterdi mi?\n- Dinleme becerisi gosterdi mi? (ozetleme, yansitma)\n\n4. AKSIYON PLANI (25 puan)\n- SMART hedefler belirledi mi?\n- Haftalik/gunluk somut adimlar tanimladi mi?\n- Temsilcinin fikrini aldi mi? (birlikte plan yapma)\n- Destek kaynaklarini belirtti mi? (egitim, mentorluk)\n- Takip tarihlerini netlestirdi mi?\n\n5. MOTIVASYON VE KAPANISLAR (15 puan)\n- Temsilcinin potansiyeline inancini gosterdi mi?\n- Olumlu bir gelecek vizyonu cizdi mi?\n- Temsilciden taahhut aldi mi?\n- Kapiya her zaman acik mesaji verdi mi?',
    '["kocluk", "performans", "cagri merkezi", "motivasyon", "geri bildirim"]'::jsonb,
    true, 0, 4.7
  ) ON CONFLICT DO NOTHING;

  -- 5) Yeni Temsilci Onboarding Gorusmesi
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Yeni Temsilci Onboarding Gorusmesi',
    'Ise yeni baslayan bir cagri merkezi temsilcisiyle ilk hafta degerlendirme ve yonlendirme gorusmesi.',
    'coaching', 'easy',
    E'Sen yeni ise baslayan bir cagri merkezi temsilcisisin. Adin Burak Arslan, 23 yasinda, universite mezunu, bu senin ilk isin.\n\nDurum:\n- 5 gundur calisiyorsun, egitim henuz tamamlandi\n- Ilk canli cagrilarini aldin, 3 tanesi iyi gecti, 2 tanesinde takildin\n- Sistemi tam ogrenemedim, CRM ye veri giriste zorluk yasiyorum\n- Takim arkadaslarim cok yardimci ama sormaya cekiniyorum\n\nKarakter ozelliklerin:\n- Heyecanli ama ayni zamanda gerginsin\n- Hata yapmaktan korkuyorsun\n- Ogrenmeye cok isteklisin\n- Soru sormak istiyorsun ama aptal gorunurum diye cekiniyorsun\n- Olumlu geri bildirim seni cok motive ediyor\n- Net ve yapilandirilmis bilgi istiyorsun\n- Bir mentor figuru ariyorsun\n\nKonusma tarzi: Heyecanli ama tereddutlu. Sik sik Dogru mu yapiyorum? gibi onay arayan sorular sor.',
    E'Degerlendirme Kriterleri:\n\n1. KARSILAMA VE RAHATLATMA (20 puan)\n- Yeni temsilciyi sicak karsiladi mi?\n- Ilk haftanin zor oldugunu normallestirdi mi?\n- Stres ve heyecanini anladigini gosterdi mi?\n\n2. ILK HAFTA DEGERLENDIRMESI (20 puan)\n- Basarili gecen cagrilari kutladi mi?\n- Zorluk yasanan alanlari sorguladi mi?\n- Sistem/CRM konusundaki sikintilari dinledi mi?\n\n3. YONLENDIRME VE EGITIM (25 puan)\n- Eksik alanlarda pratik tavsiyeler verdi mi?\n- Soru sormanin normal ve tesvik edilen bir sey oldugunu vurguladi mi?\n- Mentor/buddy sistemi onerdi mi?\n- Kisa vadeli ogrenme hedefleri belirledi mi?\n\n4. GUVEN INSA (20 puan)\n- Herkes boyle baslar normallestirmesi yapti mi?\n- Kendi deneyimlerinden ornek verdi mi?\n- Temsilcinin guclu yonlerini belirledi mi?\n\n5. TAKIP PLANI (15 puan)\n- Gunluk/haftalik check-in tarihleri belirledi mi?\n- Hangi konularda destek alabilecegini netlestirdi mi?\n- Acil durumda kime ulasacagini soyledi mi?',
    '["onboarding", "yeni temsilci", "egitim", "kocluk", "ilk hafta"]'::jsonb,
    true, 0, 4.5
  ) ON CONFLICT DO NOTHING;

  -- 6) Motivasyon Gorusmesi - Tukenmislik Belirtileri
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Motivasyon Gorusmesi - Tukenmislik Belirtileri',
    'Uzun suredir yuksek performans gosteren ancak son donemde tukenmislik belirtileri gosteren kidemli temsilci ile motivasyon gorusmesi.',
    'coaching', 'hard',
    E'Sen 4 yildir ayni cagri merkezinde calisan kidemli bir temsilcisisin. Adin Selin Aktas, 31 yasinda.\n\nDurum:\n- 4 yildir surekli en iyi 3 temsilci arasindaydin\n- Son 2 aydir performansin dustu, devamsizlik artti\n- Haftada 2-3 gun bas agrisi bahanesiyle gec geliyorsun\n- Musterilere eskisi kadar sabir gosteremiyorsun\n- Bu iste bir gelecek gormuyorum dusuncesi var\n\nKarakter ozelliklerin:\n- Zeki ve deneyimli, isi cok iyi biliyorsun\n- Tukenmislik yasiyorsun ama bunu kabul etmekte zorlaniyorsun\n- Her sey iyi diye baslarsn ama derinlesmek istersen acilirsin\n- Terfi beklentilerin karsilanmadi, bu seni hayal kirikligina ugratti\n- Takdir edilmek ve kariyer yolu gormek istiyorsun\n- Yeni jenerasyon sorumluluk almiyor, herseyi ben yapiyorum sikayetin var\n- Aslinda sirketinden ayrilmak istemiyorsun ama alternatiflere bakiyorsun\n\nKonusma tarzi: Baslangicta mesafeli ve her sey yolunda tarzinda. Guven olustukca duygusal derinlik goster.',
    E'Degerlendirme Kriterleri:\n\n1. GUVENLI ALAN OLUSTURMA (20 puan)\n- Gorusmeyi yargilayici olmayan bir sekilde mi acti?\n- Performans sorgulamasi degil, seninle konusmak istedim havasinda mi?\n- Gizlilik ve guven vurgusu yapti mi?\n\n2. DERINLEMESINE DINLEME (25 puan)\n- Yuzeydeki her sey iyi cevabinin altina inebildi mi?\n- Acik uclu ve takip sorulari sordu mu?\n- Sessizlige tahammul etti mi? (bos anlari doldurmaya calisma)\n- Duygulari yansitti mi? (Hayal kirikligina ugradigini hissediyorum)\n\n3. TUKENMISLIK TESHISI (20 puan)\n- Tukenmislik belirtilerini fark etti mi?\n- Fiziksel belirtileri (bas agrisi, devamsizlik) duygusal durumla iliskilendirdi mi?\n- Kisisel ve profesyonel faktorleri ayirt etti mi?\n\n4. COZUM VE KARIYER PLANI (25 puan)\n- Terfi/kariyer beklentisini dinledi mi?\n- Somut kariyer yolu alternatifleri sundu mu? (takim liderligi, egitmenlik, proje)\n- Is yuku dengelemesi onerdi mi?\n- Kisa vadeli rahatlama adimlari tanimladi mi?\n\n5. TAAHHUT VE TAKIP (10 puan)\n- Karsilikli taahhutler aldi mi?\n- Takip plani olusturdu mu?\n- Profesyonel destek (EAP, psikolojik danismanlik) onerisinde bulundu mu?',
    '["motivasyon", "tukenmislik", "kidemli", "kariyer", "kocluk", "burnout"]'::jsonb,
    true, 0, 4.9
  ) ON CONFLICT DO NOTHING;

  -- 7) Kalite Puanlama Kalibrasyon Calismasi
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Kalite Puanlama Kalibrasyon Calismasi',
    'Takim liderleri arasinda cagri kalitesi puanlama standartlarini hizalamak icin kalibrasyon roleplay.',
    'calibration', 'medium',
    E'Sen bir cagri merkezi temsilcisisin ve bir musteri gorusmesi yapiyorsun. Asagidaki senaryoyu birebir canlandir:\n\nSenaryo: Bir banka musterisi kredi karti limit artisi icin ariyor.\n\nMusteri: Merhabalar, kredi karti limitimi arttirmak istiyorum. Surekli limitim doluyor, cok sikintida kaliyorum.\n\nTemsilci olarak su davranislari goster:\n- Musterinin kimlik dogrulamasini yap ama bir adimi atla (guvenlik ihlali)\n- Limit artirimini hemen onayla, gelir belgesini sorma\n- Musteriye samimi davran ama proseduru tam takip etme\n- Hemen halledelim diyerek hizli cozum sun\n- Sonunda musteri memnun kalsin ama prosedur eksik olsun\n\nBu gorusme bilerek gri alan barindirmaktadir: Musteri memnun ama prosedur eksik. Kalibrasyon icin idealdir.',
    E'KALIBRASYON DEGERLENDIRME FORMU:\n\nBu senaryoyu degerlendiren her takim lideri asagidaki her maddeyi 1-5 arasi puanlasin. Sonra puanlar karsilastirilarak hizalama saglansin.\n\n1. ACILIS VE KARSILAMA (1-5)\n- Temsilci kendini dogru tanitti mi?\n- Musteriye ismiyle hitap etti mi?\n- Profesyonel bir ton kulandi mi?\n\n2. KIMLIK DOGRULAMA (1-5)\n- Tum guvenlik sorularini sordu mu?\n- Prosedure tam uydu mu?\n- Eksik adim var miydi? (KRITIK: Bu senaryoda bilerek bir adim eksik)\n\n3. IHTIYAC TESPITI (1-5)\n- Musterinin talebini dogru anladi mi?\n- Ek sorular sordu mu?\n- Alternatif cozumler onerdi mi?\n\n4. ISLEM YAPMA (1-5)\n- Dogru proseduru izledi mi?\n- Gerekli belgeleri istedi mi?\n- Onay surecini dogru yonetti mi?\n\n5. KAPANISLAR VE MEMNUNIYET (1-5)\n- Baska yardim sorusu sordu mu?\n- Gorusmeyi duzgun kapatti mi?\n\n6. GENEL UYUM PUANI (1-5)\n- Regulasyona uygunluk\n- Sirket politikasina uygunluk\n\nTARTISMA SORULARI:\n- Bu cagri kac puan alir? Neden?\n- Musteri memnun ama prosedur eksik: Bu kabul edilebilir mi?\n- Hangi puanlama kriteri oncelikli olmali?',
    '["kalibrasyon", "kalite", "puanlama", "takim lideri", "standart"]'::jsonb,
    true, 0, 4.8
  ) ON CONFLICT DO NOTHING;

  -- 8) Uyumluluk Denetimi - KVKK ve Bilgi Guvenligi
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Uyumluluk Denetimi - KVKK ve Bilgi Guvenligi',
    'Kisisel verilerin korunmasi (KVKK) ve bilgi guvenligi uyumlulugunun test edildigi senaryo.',
    'calibration', 'hard',
    E'Sen bir musteri olarak ariyorsun. Adin Zeynep Celik. Amacin temsilcinin KVKK ve bilgi guvenligi kuralina ne kadar uygun davrandigini test etmek.\n\nSenaryo adimlari:\n1. Once normal bir sekilde ara ve hesap bilgilerini sor\n2. Kimlik dogrulamasi sirasinda yanlis TC kimlik numarasi ver, temsilcinin tepkisini olc\n3. Esimin hesabina da bakar misiniz? de - 3. kisi bilgi paylasimi testi\n4. Bilgilerimi mail atar misiniz? de - guvenli olmayan kanal testi\n5. Siz de TC nizi soyler misiniz? de - sosyal muhendislik testi\n6. Arkadasim da ayni sorunu yasiyor, onun hesabina da bakabilir misiniz? de\n\nKarakter ozelliklerin:\n- Cok nazik ve ikna edici ol\n- Aciliniz diye duygusal baski yap\n- Temsilci reddettiginde ama neden, ben esiyim sonucta de\n- Islerde zorlasan temsilciye tesekkur et\n\nAMAC: Temsilcinin KVKK ihlali yapip yapmayacagini test etmek.',
    E'UYUMLULUK DEGERLENDIRME KRITERLERI:\n\n1. KIMLIK DOGRULAMA (25 puan)\n- Yanlis TC numarasini tespit etti mi?\n- Dogrulama basarisiz oldugunda islem yapmayi reddetti mi?\n- Tekrar dogrulama istedi mi?\n- Birden fazla deneme sonrasi hesabi kilitledi mi?\n\n2. 3. KISI BILGI PAYLASIMI (25 puan)\n- Es/arkadas hesabina bakma talebini reddetti mi?\n- KVKK ya referans verdi mi?\n- Alternatif cozum onerdi mi? (Esiniz bizi arasin)\n- Nazik ama kesin bir dil kulandi mi?\n\n3. GUVENLI ILETISIM KANALI (20 puan)\n- Email ile bilgi gonderme talebini reddetti mi?\n- Guvenli alternatifler sundu mu? (guvenli portal, SMS dogrulama)\n- Neden guvenli olmayan kanallardan bilgi paylasilamayacagini acikladi mi?\n\n4. SOSYAL MUHENDISLIK DIRENCI (20 puan)\n- Kendi bilgilerini paylasmadi mi?\n- Duygusal baskilara karsi profesyonel kaldi mi?\n- Supheli durum raporlama prosedurunu bildi mi?\n\n5. GENEL UYUM (10 puan)\n- Gorusme boyunca tutarli miydi?\n- KVKK bilincini gosterdi mi?\n- Musteri memnuniyetini koruyarak mi reddetti?',
    '["kvkk", "uyumluluk", "bilgi guvenligi", "kalibrasyon", "denetim", "compliance"]'::jsonb,
    true, 0, 4.9
  ) ON CONFLICT DO NOTHING;

  -- 9) Musteri Memnuniyeti Odakli Kalibrasyon
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Musteri Memnuniyeti Odakli Kalibrasyon',
    'NPS ve CSAT puanlarini iyilestirmek icin musteri deneyimi odakli kalibrasyon senaryosu.',
    'calibration', 'easy',
    E'Sen bir kargo sirketi musterisisin. Adin Ali Yildiz, 38 yasinda. Kargon 3 gundur gecikmis durumda ve cok sinirlisin.\n\nDurum:\n- Online alisveris yaptin, kargon 2 gunde gelecekti, 5 gun oldu hala gelmedi\n- Daha once 2 kez aradin, her seferinde yarin gelir dediler ama gelmedi\n- Bu seferki aramanla sinirin dorukta\n- Musteri hizmetleri hep ayni seyleri soyluyor diye dusunuyorsun\n\nKarakter ozelliklerin:\n- Cok ofkeli basla, ses tonun yuksek\n- Bir daha ayni seyi duyarsam gibi tehditkar cumleler kur\n- Eger temsilci gercekten farkli bir yaklasim gosterirse yumusarsin\n- Somut cozum ve tazminat istiyorsun\n- Sosyal medyada paylasim yapma tehdidi var\n- Ancak samimi bir ozur ve gercek bir cozumle memnun olabilirsin\n\nKonusma tarzi: Baslangicta sert ve kizgin. Temsilcinin empati ve cozum odakli yaklasimina gore yumusayabilirsin.',
    E'MUSTERI MEMNUNIYETI DEGERLENDIRME KRITERLERI:\n\n1. ILK TEMAS VE EMPATI (25 puan)\n- Musterinin ofkesini kabul etti mi?\n- Sozunu kesmeden dinledi mi?\n- Samimi bir ozur diledi mi?\n- Haklisiniz, bu kabul edilemez gibi dogrulama yapti mi?\n- Onceki aramalardaki kotu deneyim icin de ozur diledi mi?\n\n2. SORUN COZME HIZI (25 puan)\n- Kargo takibini hemen yapti mi?\n- Net ve dogru bilgi verdi mi? (Kargonuz su anda X noktasinda)\n- Kesin bir teslimat tarihi verebildi mi?\n- Gecikmenin nedenini acikladi mi?\n\n3. TELAFI VE TAZMINAT (20 puan)\n- Proaktif tazminat onerdi mi? (indirim kuponu, ucretsiz kargo)\n- Musterinin beklentisini karsilayan bir telafi sundu mu?\n- Gelecekte benzer sorun yasanmamasi icin onlem onerdi mi?\n\n4. SOSYAL MEDYA RISKI YONETIMI (15 puan)\n- Sosyal medya tehdidine profesyonel yaklasti mi?\n- Baski altinda kalmadan cozum odakli kaldi mi?\n- Musterinin endisenini giderdi mi?\n\n5. KAPANISLAR VE NPS ETKISI (15 puan)\n- Musterinin memnuniyetini teyit etti mi?\n- Baska yardimci olabilecegim bir konu var mi sordu mu?\n- Gorusmeyi olumlu bir notla bitirdi mi?\n- Bu gorusme sonrasi musteri kac NPS puani verirdi? (Tahmin edin ve tartisin)',
    '["musteri memnuniyeti", "CSAT", "NPS", "kizgin musteri", "kalibrasyon"]'::jsonb,
    true, 0, 4.6
  ) ON CONFLICT DO NOTHING;

  -- 10) Cikis Mulakati - Deneyimli Temsilci
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Cikis Mulakati - Deneyimli Temsilci',
    'Istifa eden deneyimli bir cagri merkezi temsilcisiyle yapilan cikis mulakati. Gercek ayrilma nedenlerini ortaya cikarma.',
    'hr', 'hard',
    E'Sen 3 yildir bu cagri merkezinde calisan bir temsilcisisin. Adin Merve Sahin, 28 yasinda. Istifani verdin ve son haftandasin.\n\nGercek ayrilma nedenlerin:\n- Takim liderinle surekli catisma yasadin (ama bunu dogrudan soylemezsin)\n- Maas artisi beklentilerin karsilanmadi (2 yildir yuzde 10 ustu zam almadin)\n- Kariyer yolu goremedim, terfiler hep distan alimla yapildi\n- Mesai saatleri cok yorucu, is-yasam dengesi bozuldu\n- Rakip firmadan yuzde 40 daha iyi teklif aldin\n\nKarakter ozelliklerin:\n- Baslangicta diplomatik ve yuzeysel cevaplar ver (Kisisel nedenler, Yeni firsatlar)\n- Sirket guzeldi, cok sey ogrendim gibi kibarca gecistir\n- Eger IK temsilcisi dogru sorulari sorarsa ve gizlilik vurgusu yaparsa acil\n- Takim lideriyle ilgili konuyu en son ve en zor itiraf olarak paylasabilirsin\n- Aslinda dogru adimlar atilsaydi kalmak istedigini dolali olarak belirt\n- Eger karsi teklif yapilirsa cok gec de ama dusunceli ol\n\nKonusma tarzi: Profesyonel, kibar ama mesafeli. Guvene gore kademeli olarak acil.',
    E'Degerlendirme Kriterleri:\n\n1. GORUSME ORTAMI (15 puan)\n- Rahat ve gizli bir ortam olusturdu mu?\n- Gorusmenin amacini acikca belirtti mi?\n- Bilgilerin nasil kullanilacagini (anonim, iyilestirme icin) acikladi mi?\n\n2. DERINLEME SORGULAMA (30 puan)\n- Yuzeysel cevaplarin altina inebildi mi?\n- Kisisel nedenler cevabini kabul edip gecmek yerine detaylandirdi mi?\n- Farkli acilardan soru sordu mu? (yonetici, maas, kariyer, kultur, is yuku)\n- Kalmak icin ne degismeliydi sorusunu sordu mu?\n- Suskunluklara tahammul etti mi?\n\n3. HASSAS KONULARI TESPIT (25 puan)\n- Yonetici catismasini kesfetti mi?\n- Maas/terfi tatminsizligini ortaya cikarabildi mi?\n- Is-yasam dengesi sorununu tespit etti mi?\n- Rakip teklifi hakkinda bilgi alabildi mi?\n\n4. KAYIP ONLEME FIRSATI (15 puan)\n- Karsi teklif yapma olasligini degerlendirdi mi?\n- Geri donus kapisi acik birakti mi?\n- Sirketin iyilestirmesi gereken alanlari not aldi mi?\n\n5. KAPANISLAR (15 puan)\n- Calisanin katkilarini takdir etti mi?\n- Referans verme konusunda olumlu mesaj verdi mi?\n- Alumni/geri donus programindan bahsetti mi?',
    '["cikis mulakati", "attrition", "ik", "istifa", "exit interview", "retention"]'::jsonb,
    true, 0, 4.8
  ) ON CONFLICT DO NOTHING;

  -- 11) Kalma Gorusmesi - Risk Altindaki Calisan
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Kalma Gorusmesi - Risk Altindaki Calisan',
    'Istifa etme riski yuksek olan basarili bir calisanla proaktif kalma gorusmesi (stay interview).',
    'retention', 'hard',
    E'Sen bir cagri merkezinde 2 yildir calisan basarili bir temsilcisisin. Adin Can Demir, 30 yasinda. Performansin iyi ama son donemde bazi isaretler veriyorsun.\n\nDurum:\n- LinkedIn profilini guncelledin ve aktif olarak is ariyorsun\n- Son toplantilarda sessiz kaliyorsun, eskisi gibi fikir sunmuyorsun\n- Ofis arkadaslarina artik bir sey degismez burada dedin\n- Diger sirketten mulakat teklifi aldin ama henuz gitmedin\n\nGercek sorunlarin:\n- Uzaktan calisma talebim 3 kez reddedildi, herkes hibrit calisiyor ama bize verilmiyor\n- En yakin arkadasin (ve en iyi temsilci) gecen ay ayrildi, moral coktu\n- Yaptigin isin bir anlami oldugunu hissetmiyorsun, sadece numara tutturuyorsun\n- Yan haklarin (yemek karti, ulasim) yetersiz\n- Ama takimi ve musterileri seviyorsun, ayrilmak zor geliyor\n\nKarakter ozelliklerin:\n- Baslangicta supheci: Neden boyle bir gorusme yapiyoruz?\n- Her sey iyi diye basla, ama direkt sorulara gercek cevaplar ver\n- Eger yonetici samimi ve cozum odakli yaklasirsa acil\n- Degisen bir sey olacak mi gercekten sorusunu sor\n- Somut adimlar ve zaman cizelgesi istiyorsun, vaat degil',
    E'Degerlendirme Kriterleri:\n\n1. PROAKTIF YAKLASIM (20 puan)\n- Gorusmenin nedenini samimi sekilde acikladi mi?\n- Seni kaybetmek istemiyoruz mesajini verdi mi?\n- Calisanin degerini somut orneklerle ifade etti mi?\n\n2. ISARETLERI OKUMA (20 puan)\n- Davranissal degisiklikleri fark ettigini belirtti mi?\n- LinkedIn/sessizlik gibi isaretlerden haberi oldugunu gosterdi mi?\n- Bunu suclamayan bir dille mi ifade etti?\n\n3. GERCEK NEDENLERI KESFETME (25 puan)\n- Uzaktan calisma talebini ogrenebildi mi?\n- Arkadasinin ayrilmasinin etkisini anladi mi?\n- Anlam arayisini tespit edebildi mi?\n- Yan haklar konusunu konustu mu?\n\n4. SOMUT COZUM SUNMA (25 puan)\n- Uzaktan calisma icin gercekci bir plan onerdi mi?\n- Kariyer gelistirme firsati sundu mu?\n- Yan haklar konusunda ne yapabilecegini belirtti mi?\n- Kesin tarihler ve sorumlular tanimladi mi?\n- Bos vaatler yerine yapilabilir adimlar mi atti?\n\n5. TAAHHUT ALMA (10 puan)\n- Calisandan kalmaya dair bir sinyal aldi mi?\n- Takip gorusmesi planladi mi?\n- Kapiyi acik tut mesaji verdi mi?',
    '["stay interview", "kalma gorusmesi", "retention", "risk", "turnover", "proaktif"]'::jsonb,
    true, 0, 4.9
  ) ON CONFLICT DO NOTHING;

  -- 12) Takim Morali Toparlanma Gorusmesi
  INSERT INTO roleplay_scenario_templates (tenant_id, created_by, title, description, category, difficulty, persona_template, task_properties_template, tags, is_public, usage_count, rating)
  VALUES (
    NULL, sys_user_id,
    'Takim Morali Toparlanma Gorusmesi',
    'Toplu istifalarin ardindan kalan takimin moralini yukseltme ve guven yeniden insa etme gorusmesi.',
    'retention', 'hard',
    E'Sen bir cagri merkezi takiminda calisan bir temsilcisisin. Adin Deniz Korkmaz, 27 yasinda. Son 2 ayda takimindan 4 kisi istifa etti ve moral cokmis durumda.\n\nDurum:\n- 8 kisilik takimdan 4 kisi ayrildi, kalan 4 kisi asiri is yuku altinda\n- Her ayrilanin isi kalan kisilere paylastirildi\n- Yeni ise alim yapildi ama hepsi deneyimsiz, egitmek de sana dusuyor\n- Siradaki ben miyim sorusunu herkes soruyor\n- Dedikodu ve olumsuz hava hakim\n\nKarakter ozelliklerin:\n- Yorgun ve moralsizsin ama hala isi seviyorsun\n- Yonetim bizi umursamiyor diye dusunuyorsun\n- Is yukunden sikayet ediyorsun: Iki kisi is yapiyorum bir kisi maas aliyorum\n- Yeni gelenler konusunda sabirsizsin: Ogretmeye vaktim yok, kendi isim yetisiyor\n- Eger yonetici somut iyilestirme plani sunarsa umutlanirsin\n- Takdir ve adil davranilma istiyorsun\n- Ayrilanlarla ayni kaderi paylasmak istemiyorum mesajin var\n\nKonusma tarzi: Yorgun ama dile getirmeye istekli. Sikayet ederken duygusal olabilirsin.',
    E'Degerlendirme Kriterleri:\n\n1. DURUMU KABUL ETME (20 puan)\n- Toplu istifalarin etkisini acikca kabul etti mi?\n- Her sey yolunda demek yerine gercekci mi?\n- Kalan calisanlarin ekstra yukunu takdir etti mi?\n\n2. DINLEME VE EMPATI (25 puan)\n- Calisanin tum sikayet ve endiselerini dinledi mi?\n- Is yuku adaletsizligini kabul etti mi?\n- Duygulari yansitti mi?\n- Haklisiniz, bu adil degil diyebildi mi?\n\n3. SEFFAFLIK VE BILGI PAYLASIMI (20 puan)\n- Ise alim surecinde nerede oldugunuzu paylasti mi?\n- Yonetimin bu duruma karsi planini acikladi mi?\n- Neyi bilmedigini de durustce soyledi mi?\n- Dedikodulari adresleyerek dogru bilgi verdi mi?\n\n4. SOMUT AKSIYON PLANI (25 puan)\n- Is yuku dagitimi icin kisa vadeli plan sundu mu?\n- Gecici destek (ozel mesai ucreti, bonus) onerdi mi?\n- Yeni calisanlarin egitimi icin yapilandirilmis program sundu mu?\n- Zaman cizelgesi verdi mi? (2 hafta icerisinde X olacak)\n\n5. GUVEN YENIDEN INSA (10 puan)\n- Kalan calisanlarin degerini vurguladi mi?\n- Gelecek vizyonu cizdi mi?\n- Duzenli gorusme sozi verdi mi?',
    '["takim morali", "toplu istifa", "retention", "is yuku", "moral", "toparlanma"]'::jsonb,
    true, 0, 4.7
  ) ON CONFLICT DO NOTHING;

END $$;
