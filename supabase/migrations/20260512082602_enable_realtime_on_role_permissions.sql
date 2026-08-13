/*
  # Enable realtime on role_permissions table

  1. Changes
    - Enable realtime publication on `role_permissions` table
    - This allows logged-in users to receive live permission updates when their role's permissions change

  2. Purpose
    - When an admin updates a role's permissions in Role Management,
      all users with that role will automatically get their permissions refreshed
      without needing to log out and log back in
*/

ALTER PUBLICATION supabase_realtime ADD TABLE role_permissions;
