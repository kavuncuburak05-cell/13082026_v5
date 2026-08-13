/*
  # Enable Realtime on Roleplay Tables

  1. Changes
    - Add `roleplay_sessions` table to Supabase Realtime publication
    - Add `roleplay_assignments` table to Supabase Realtime publication
  
  2. Purpose
    - Enables live data updates on SaiPlay Sessions and Overview pages
    - Users will see new assignments and session status changes in real-time
    - Admins will see all tenant sessions update live without page refresh

  3. Important Notes
    - Only these two tables are added; existing `user_profiles` realtime remains unchanged
    - RLS policies on these tables continue to control data access
*/

ALTER PUBLICATION supabase_realtime ADD TABLE roleplay_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE roleplay_assignments;
