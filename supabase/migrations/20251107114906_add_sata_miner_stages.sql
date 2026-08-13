/*
  # Add Sata Miner Stages Support

  1. Changes
    - Add `stage_1_result` column to store initial search/research results
    - Add `stage_2_result` column to store blog title suggestions after second approval
    - Add `stage_1_completed_at` timestamp
    - Add `stage_2_completed_at` timestamp

  2. Notes
    - stage_1_result: İlk arama ve araştırma sonuçları (detaylı içerik)
    - stage_2_result: İkinci onaydan sonra üretilen blog başlık önerileri
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sata_miner_sessions' AND column_name = 'stage_1_result'
  ) THEN
    ALTER TABLE sata_miner_sessions ADD COLUMN stage_1_result jsonb DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sata_miner_sessions' AND column_name = 'stage_2_result'
  ) THEN
    ALTER TABLE sata_miner_sessions ADD COLUMN stage_2_result jsonb DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sata_miner_sessions' AND column_name = 'stage_1_completed_at'
  ) THEN
    ALTER TABLE sata_miner_sessions ADD COLUMN stage_1_completed_at timestamptz DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sata_miner_sessions' AND column_name = 'stage_2_completed_at'
  ) THEN
    ALTER TABLE sata_miner_sessions ADD COLUMN stage_2_completed_at timestamptz DEFAULT NULL;
  END IF;
END $$;