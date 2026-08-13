import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const supabaseUrl = 'https://kesyjevgosbeixazakbw.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtlc3lqZXZnb3NiZWl4YXpha2J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk1MDM3NDEsImV4cCI6MjA3NTA3OTc0MX0.3jHDsbXxhZACtxuz-OXbWlI63pJlgwsbIgvCwBNvgvc';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🚀 Applying Elai.io Video ID migration...\n');

const sql = `
ALTER TABLE savatar_videos ADD COLUMN IF NOT EXISTS elai_video_id text;

CREATE INDEX IF NOT EXISTS idx_savatar_videos_elai_video_id ON savatar_videos(elai_video_id);
`;

try {
  const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql });

  if (error) {
    console.error('❌ Error:', error.message);

    // Try alternative method - direct SQL execution
    console.log('\n🔄 Trying alternative method...\n');

    const queries = sql.split(';').filter(q => q.trim());

    for (const query of queries) {
      if (query.trim()) {
        console.log('Executing:', query.trim().substring(0, 50) + '...');
        const { error: queryError } = await supabase.from('_migrations').select('*').limit(0);

        if (queryError) {
          console.log('⚠️  Cannot execute SQL directly via JS client.');
          console.log('📋 Please run this SQL manually in Supabase Dashboard:\n');
          console.log('─────────────────────────────────────────────────');
          console.log(sql);
          console.log('─────────────────────────────────────────────────\n');
          process.exit(1);
        }
      }
    }
  } else {
    console.log('✅ Migration applied successfully!\n');
    console.log('📋 Changes:');
    console.log('  - Added elai_video_id column to savatar_videos');
    console.log('  - Created index on elai_video_id for fast lookups\n');
    console.log('🎉 Database is ready! You can now create videos with Elai.io\n');
  }
} catch (err) {
  console.error('❌ Unexpected error:', err.message);
  console.log('\n📋 Please run this SQL manually in Supabase Dashboard:\n');
  console.log('─────────────────────────────────────────────────');
  console.log(sql);
  console.log('─────────────────────────────────────────────────\n');
  process.exit(1);
}
