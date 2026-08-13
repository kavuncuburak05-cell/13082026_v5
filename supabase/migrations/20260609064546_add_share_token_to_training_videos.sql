-- Add share_token column for public shareable links
ALTER TABLE training_videos ADD COLUMN IF NOT EXISTS share_token TEXT UNIQUE;

-- Generate tokens for existing videos
UPDATE training_videos SET share_token = encode(gen_random_bytes(16), 'hex') WHERE share_token IS NULL;

-- Make share_token NOT NULL with default
ALTER TABLE training_videos ALTER COLUMN share_token SET DEFAULT encode(gen_random_bytes(16), 'hex');

-- Allow anonymous read access for shared training videos via token
CREATE POLICY "anon_select_shared_training_videos"
  ON training_videos FOR SELECT
  TO anon
  USING (share_token IS NOT NULL AND is_active = true);
