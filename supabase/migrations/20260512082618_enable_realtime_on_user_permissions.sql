/*
  # Enable realtime on user_permissions table

  1. Changes
    - Enable realtime publication on `user_permissions` table
    - This allows logged-in users to receive live permission updates when their
      per-user permissions are modified by an admin

  2. Purpose
    - When an admin updates a user's individual permissions via the User Permission Modal,
      that user will automatically get their permissions refreshed in real-time
*/

ALTER PUBLICATION supabase_realtime ADD TABLE user_permissions;
