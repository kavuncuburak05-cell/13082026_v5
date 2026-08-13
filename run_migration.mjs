import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const supabaseUrl = 'https://kesyjevgosbeixazakbw.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtlc3lqZXZnb3NiZWl4YXpha2J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk1MDM3NDEsImV4cCI6MjA3NTA3OTc0MX0.3jHDsbXxhZACtxuz-OXbWlI63pJlgwsbIgvCwBNvgvc';

const supabase = createClient(supabaseUrl, supabaseKey);

const sql = readFileSync('./supabase/migrations/20251127120000_create_savatar_videos_complete.sql', 'utf8');

console.log('🚀 Applying Savatar migration to Supabase...\n');

try {
  const { data, error } = await supabase.rpc('query', { query_text: sql });
  
  if (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } else {
    console.log('✅ Migration applied successfully!');
    console.log('Data:', data);
  }
} catch (err) {
  console.error('❌ Exception:', err.message);
  process.exit(1);
}
