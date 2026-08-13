/*
  # Kariyer Önerisi Alanı Ekleme

  1. Değişiklikler
    - `candidate_analysis_results` tablosuna `kariyer_onerisi` (text) kolonu eklendi
    - Mevcut kayıtlar için NULL değer izni verildi
    - İndeks eklenmedi (tam metin arama gereksinimi şu an yok)

  2. Notlar
    - Bu alan Flowise webhook'undan gelen yeni kariyer önerisi verilerini saklar
    - Nullable olarak ayarlandı çünkü eski kayıtlarda bu veri olmayacak
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'candidate_analysis_results' AND column_name = 'kariyer_onerisi'
  ) THEN
    ALTER TABLE candidate_analysis_results ADD COLUMN kariyer_onerisi text;
  END IF;
END $$;