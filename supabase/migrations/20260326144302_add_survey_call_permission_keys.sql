/*
  # Add survey call permission keys to existing roles

  1. Changes
    - Adds `sai_agent.survey_call.view` and `sai_agent.survey_call.create` permission keys
      to all existing custom roles that already have SAI Agent permissions

  2. Permission Assignment
    - User roles (base_role = 'user'): view only
    - Admin roles (base_role = 'admin'): view + create
    - SuperAdmin roles (base_role = 'superadmin'): view + create

  3. Notes
    - Uses ON CONFLICT to avoid duplicates
    - Only adds to roles that already exist
*/

INSERT INTO role_permissions (role_id, permission_key, allowed)
SELECT cr.id, 'sai_agent.survey_call.view', true
FROM custom_roles cr
WHERE cr.base_role IN ('user', 'admin', 'superadmin')
ON CONFLICT (role_id, permission_key) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_key, allowed)
SELECT cr.id, 'sai_agent.survey_call.create', true
FROM custom_roles cr
WHERE cr.base_role IN ('admin', 'superadmin')
ON CONFLICT (role_id, permission_key) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_key, allowed)
SELECT cr.id, 'sai_agent.survey_call.create', false
FROM custom_roles cr
WHERE cr.base_role = 'user'
ON CONFLICT (role_id, permission_key) DO NOTHING;