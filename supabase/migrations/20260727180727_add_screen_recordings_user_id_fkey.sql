/*
# Add user_id FK to screen_recordings for PostgREST joins

1. Modified Tables
   - `screen_recordings`
     - Add FK `screen_recordings_user_id_fkey` from `user_id` → `user_profiles(id)`

2. Notes
   - Required for Supabase client embedded queries like
     `screen_recordings.select('*, user_profiles!screen_recordings_user_id_fkey(...)')`
   - NOTIFY pgrst to reload schema cache immediately
*/

ALTER TABLE screen_recordings
  DROP CONSTRAINT IF EXISTS screen_recordings_user_id_fkey;

ALTER TABLE screen_recordings
  ADD CONSTRAINT screen_recordings_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES user_profiles(id) ON DELETE CASCADE;

NOTIFY pgrst, 'reload schema';
