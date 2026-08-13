/*
  # Enable Realtime on coaching tips table

  1. Changes
    - Add `roleplay_coaching_tips` table to Supabase Realtime publication
    - This allows real-time subscription for coaching tips sent from LiveCoaching
      to appear instantly on the RolePlayCallScreen

  2. Notes
    - The `roleplay_sessions` table is already in the publication (migration 20260408115127)
    - This fixes the issue where coaching tips were not appearing in the session screen
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
    AND tablename = 'roleplay_coaching_tips'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE roleplay_coaching_tips;
  END IF;
END $$;
