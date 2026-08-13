const https = require('https');

const supabaseUrl = 'kesyjevgosbeixazakbw.supabase.co';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtlc3lqZXZnb3NiZWl4YXpha2J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk1MDM3NDEsImV4cCI6MjA3NTA3OTc0MX0.3jHDsbXxhZACtxuz-OXbWlI63pJlgwsbIgvCwBNvgvc';

// SQL to execute
const sql = `
CREATE TABLE IF NOT EXISTS savatar_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  video_title text NOT NULL,
  avatar_id text NOT NULL,
  avatar_name text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  script text NOT NULL,
  quality text NOT NULL DEFAULT 'HD',
  background text DEFAULT 'gradient-blue',
  video_url text,
  thumbnail_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processing', 'completed', 'failed')),
  duration integer DEFAULT 0,
  file_size bigint,
  error_message text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_savatar_videos_tenant_id ON savatar_videos(tenant_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_user_id ON savatar_videos(user_id);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_status ON savatar_videos(status);
CREATE INDEX IF NOT EXISTS idx_savatar_videos_created_at ON savatar_videos(created_at DESC);

ALTER TABLE savatar_videos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own videos" ON savatar_videos;
CREATE POLICY "Users can view own videos" ON savatar_videos FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own videos" ON savatar_videos;
CREATE POLICY "Users can create own videos" ON savatar_videos FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own videos" ON savatar_videos;
CREATE POLICY "Users can update own videos" ON savatar_videos FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own videos" ON savatar_videos;
CREATE POLICY "Users can delete own videos" ON savatar_videos FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view tenant videos" ON savatar_videos;
CREATE POLICY "Admins can view tenant videos" ON savatar_videos FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM user_profiles WHERE user_profiles.id = auth.uid() AND user_profiles.tenant_id = savatar_videos.tenant_id AND user_profiles.role IN ('admin', 'superadmin')));

CREATE OR REPLACE FUNCTION update_savatar_videos_updated_at() RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_savatar_videos_updated_at_trigger ON savatar_videos;
CREATE TRIGGER update_savatar_videos_updated_at_trigger BEFORE UPDATE ON savatar_videos FOR EACH ROW EXECUTE FUNCTION update_savatar_videos_updated_at();

ALTER TABLE tenants ADD COLUMN IF NOT EXISTS elai_api_key text;
UPDATE tenants SET elai_api_key = 'hIRcDhi3Eh2L9s5k1rtEiV7bx0TAXucE' WHERE elai_api_key IS NULL OR elai_api_key = '';
`;

const data = JSON.stringify({ query: sql });

const options = {
  hostname: supabaseUrl,
  port: 443,
  path: '/rest/v1/rpc/exec',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'apikey': anonKey,
    'Authorization': `Bearer ${anonKey}`,
    'Content-Length': data.length
  }
};

console.log('🚀 Applying migration to Supabase...\n');

const req = https.request(options, (res) => {
  let body = '';
  
  res.on('data', (chunk) => {
    body += chunk;
  });
  
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('Response:', body);
    
    if (res.statusCode === 200 || res.statusCode === 201) {
      console.log('\n✅ Migration applied successfully!');
    } else {
      console.log('\n❌ Failed to apply migration');
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Error:', error);
});

req.write(data);
req.end();
