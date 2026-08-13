/*
  # Add Full SaiPlay Permission Keys for All Screens

  1. New Permission Keys
    - `roleplay.marketplace.view` - View scenario marketplace
    - `roleplay.marketplace.create` - Create marketplace templates
    - `roleplay.marketplace.delete` - Delete marketplace templates
    - `roleplay.team.view` - View team simulations
    - `roleplay.team.create` - Create team simulations
    - `roleplay.results.view` - View results
    - `roleplay.results.export` - Export results
    - `roleplay.playback.view` - View playback recordings
    - `roleplay.analytics.view` - View analytics
    - `roleplay.analytics.export` - Export analytics data
    - `roleplay.leaderboard.view` - View leaderboard
    - `roleplay.benchmark.view` - View benchmark
    - `roleplay.development.view` - View development plans
    - `roleplay.development.create` - Create development plans
    - `roleplay.development.edit` - Edit development plans
    - `roleplay.certificates.view` - View certificates
    - `roleplay.certificates.create` - Create certificates

  2. Role Assignments
    - User roles: view-only access to all screens
    - Admin roles: full access (view + create + edit + delete + export)
    - Superadmin roles: full access (same as admin)
*/

DO $$
DECLARE
  r RECORD;
  new_keys text[];
  admin_keys text[];
  user_keys text[];
  k text;
BEGIN
  admin_keys := ARRAY[
    'roleplay.marketplace.view', 'roleplay.marketplace.create', 'roleplay.marketplace.delete',
    'roleplay.team.view', 'roleplay.team.create',
    'roleplay.results.view', 'roleplay.results.export',
    'roleplay.playback.view',
    'roleplay.analytics.view', 'roleplay.analytics.export',
    'roleplay.leaderboard.view',
    'roleplay.benchmark.view',
    'roleplay.development.view', 'roleplay.development.create', 'roleplay.development.edit',
    'roleplay.certificates.view', 'roleplay.certificates.create'
  ];

  user_keys := ARRAY[
    'roleplay.marketplace.view',
    'roleplay.team.view',
    'roleplay.results.view',
    'roleplay.playback.view',
    'roleplay.analytics.view',
    'roleplay.leaderboard.view',
    'roleplay.benchmark.view',
    'roleplay.development.view',
    'roleplay.certificates.view'
  ];

  FOR r IN SELECT cr.id, cr.base_role FROM custom_roles cr
  LOOP
    IF r.base_role IN ('admin', 'superadmin') THEN
      FOREACH k IN ARRAY admin_keys
      LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (r.id, k, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    ELSIF r.base_role = 'user' THEN
      FOREACH k IN ARRAY user_keys
      LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (r.id, k, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    END IF;
  END LOOP;
END $$;
