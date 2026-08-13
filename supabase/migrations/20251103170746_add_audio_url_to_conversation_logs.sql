/*
  # Ses Kaydı URL'i Ekleme

  1. Değişiklikler
    - `conversation_logs` tablosuna `audio_url` kolonu ekleniyor
    - Audio dosyalarının URL'lerini saklamak için text tipinde kolon
    - Nullable (opsiyonel) - eski kayıtlar için null olabilir
  
  2. Notlar
    - ElevenLabs API'den çekilen ses kayıtları bu kolonda saklanacak
    - URL'ler geçici olabilir, bu yüzden periyodik güncelleme gerekebilir
*/

-- Add audio_url column to conversation_logs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'conversation_logs' AND column_name = 'audio_url'
  ) THEN
    ALTER TABLE conversation_logs ADD COLUMN audio_url text;
  END IF;
END $$;
