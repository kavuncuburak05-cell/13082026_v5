/*
  # Add RolePlay Task Assignment and Sessions Permission Keys

  1. Changes
    - Insert new permission keys for roleplay.task_assignment and roleplay.sessions
    - Admin and superadmin system roles get full access
    - User system roles get view and start access

  2. New Permission Keys
    - roleplay.task_assignment.view
    - roleplay.task_assignment.create
    - roleplay.task_assignment.delete
    - roleplay.sessions.view
    - roleplay.sessions.start
*/

DO $$
DECLARE
  role_rec RECORD;
  perm_key TEXT;
  admin_perms TEXT[] := ARRAY[
    'roleplay.task_assignment.view',
    'roleplay.task_assignment.create',
    'roleplay.task_assignment.delete',
    'roleplay.sessions.view',
    'roleplay.sessions.start'
  ];
  user_perms TEXT[] := ARRAY[
    'roleplay.sessions.view',
    'roleplay.sessions.start'
  ];
BEGIN
  FOR role_rec IN SELECT id, base_role FROM custom_roles WHERE is_system = true LOOP
    IF role_rec.base_role IN ('admin', 'superadmin') THEN
      FOREACH perm_key IN ARRAY admin_perms LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    ELSIF role_rec.base_role = 'user' THEN
      FOREACH perm_key IN ARRAY user_perms LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    END IF;
  END LOOP;
END $$;
