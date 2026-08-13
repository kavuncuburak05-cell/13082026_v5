/*
  # Enable Realtime on user_profiles table

  1. Changes
    - Enables Realtime replication on the `user_profiles` table
    - This allows the frontend to receive live updates when a user's role,
      plan, or other profile fields are changed by an admin

  2. Why
    - When an admin changes a user's role (e.g., user -> admin), the changed
      user's session should reflect the new permissions immediately without
      requiring a page refresh or re-login
*/

ALTER PUBLICATION supabase_realtime ADD TABLE user_profiles;
