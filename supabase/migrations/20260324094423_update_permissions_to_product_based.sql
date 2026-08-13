/*
  # Update Permission Keys to Product-Based Structure

  1. Changes
    - Remove old generic permission keys from role_permissions
    - Insert new product-module-based permission keys for all existing roles
    - New permission key format: product.screen.action (e.g. sanalyzer.dashboard.view, sai_agent.designer.create)

  2. Products and Their Screens
    - SAnalyzer: dashboard, start_analysis, analysis_results
    - SAI Agent: designer, voice_library, interview_scheduler, appointment_scheduler, demos, interview_results, sai_dashboard, sai_analytics, conversation_logs, vapi_reports, appointment_tracking
    - SAvatar: dashboard, create_video, videos, projects
    - SAForce: overview, customers, deals, email_marketing, activities
    - Sata Miner: overview, companies, results
    - Saliytcs: overview, results
    - RolePlay: overview, scenarios
    - Admin: users, tenants, roles, pricing (system permissions)
    - Settings: profile, api_keys, financial (system permissions)

  3. Permission Seeding
    - User roles: view-only permissions for most screens
    - Admin roles: full permissions for all product screens + admin panel
    - Superadmin roles: all permissions including system management
*/

-- Remove old generic permission keys that don't follow the new product.screen.action format
DELETE FROM role_permissions
WHERE permission_key NOT LIKE '%.%.%';

-- Seed new permissions for existing roles
DO $$
DECLARE
  role_rec RECORD;
  perm_key TEXT;

  -- User role: view-only for most things
  user_perms TEXT[] := ARRAY[
    'sanalyzer.dashboard.view',
    'sanalyzer.start_analysis.view', 'sanalyzer.start_analysis.create',
    'sanalyzer.analysis_results.view',
    'sai_agent.designer.view',
    'sai_agent.voice_library.view',
    'sai_agent.interview_scheduler.view',
    'sai_agent.appointment_scheduler.view',
    'sai_agent.demos.view',
    'sai_agent.interview_results.view',
    'sai_agent.sai_dashboard.view',
    'sai_agent.sai_analytics.view',
    'sai_agent.conversation_logs.view',
    'sai_agent.vapi_reports.view',
    'sai_agent.appointment_tracking.view',
    'savatar.dashboard.view',
    'savatar.create_video.view', 'savatar.create_video.create',
    'savatar.videos.view',
    'savatar.projects.view',
    'saforce.overview.view',
    'saforce.customers.view',
    'saforce.deals.view',
    'saforce.email_marketing.view',
    'saforce.activities.view',
    'sata_miner.overview.view',
    'sata_miner.companies.view',
    'sata_miner.results.view',
    'saliytcs.overview.view',
    'saliytcs.results.view',
    'roleplay.overview.view',
    'roleplay.scenarios.view',
    'settings.profile.view', 'settings.profile.edit'
  ];

  -- Admin role: full product access + admin
  admin_perms TEXT[] := ARRAY[
    'sanalyzer.dashboard.view',
    'sanalyzer.start_analysis.view', 'sanalyzer.start_analysis.create',
    'sanalyzer.analysis_results.view', 'sanalyzer.analysis_results.delete', 'sanalyzer.analysis_results.export',
    'sai_agent.designer.view', 'sai_agent.designer.create', 'sai_agent.designer.edit', 'sai_agent.designer.delete',
    'sai_agent.voice_library.view',
    'sai_agent.interview_scheduler.view', 'sai_agent.interview_scheduler.create',
    'sai_agent.appointment_scheduler.view', 'sai_agent.appointment_scheduler.create',
    'sai_agent.demos.view',
    'sai_agent.interview_results.view', 'sai_agent.interview_results.delete',
    'sai_agent.sai_dashboard.view',
    'sai_agent.sai_analytics.view', 'sai_agent.sai_analytics.export',
    'sai_agent.conversation_logs.view', 'sai_agent.conversation_logs.delete',
    'sai_agent.vapi_reports.view', 'sai_agent.vapi_reports.delete',
    'sai_agent.appointment_tracking.view', 'sai_agent.appointment_tracking.edit',
    'savatar.dashboard.view',
    'savatar.create_video.view', 'savatar.create_video.create',
    'savatar.videos.view', 'savatar.videos.delete',
    'savatar.projects.view', 'savatar.projects.create', 'savatar.projects.delete',
    'saforce.overview.view',
    'saforce.customers.view', 'saforce.customers.create', 'saforce.customers.edit', 'saforce.customers.delete',
    'saforce.deals.view', 'saforce.deals.create', 'saforce.deals.edit', 'saforce.deals.delete',
    'saforce.email_marketing.view', 'saforce.email_marketing.create', 'saforce.email_marketing.delete',
    'saforce.activities.view', 'saforce.activities.create',
    'sata_miner.overview.view', 'sata_miner.overview.run',
    'sata_miner.companies.view',
    'sata_miner.results.view', 'sata_miner.results.export',
    'saliytcs.overview.view',
    'saliytcs.results.view', 'saliytcs.results.export',
    'roleplay.overview.view',
    'roleplay.scenarios.view', 'roleplay.scenarios.create', 'roleplay.scenarios.edit',
    'admin.users.view', 'admin.users.create', 'admin.users.edit', 'admin.users.delete',
    'admin.roles.view', 'admin.roles.manage',
    'settings.profile.view', 'settings.profile.edit',
    'settings.api_keys.view', 'settings.api_keys.manage',
    'settings.financial.view'
  ];

  -- Superadmin role: everything
  superadmin_perms TEXT[] := ARRAY[
    'sanalyzer.dashboard.view',
    'sanalyzer.start_analysis.view', 'sanalyzer.start_analysis.create',
    'sanalyzer.analysis_results.view', 'sanalyzer.analysis_results.delete', 'sanalyzer.analysis_results.export',
    'sai_agent.designer.view', 'sai_agent.designer.create', 'sai_agent.designer.edit', 'sai_agent.designer.delete',
    'sai_agent.voice_library.view',
    'sai_agent.interview_scheduler.view', 'sai_agent.interview_scheduler.create',
    'sai_agent.appointment_scheduler.view', 'sai_agent.appointment_scheduler.create',
    'sai_agent.demos.view',
    'sai_agent.interview_results.view', 'sai_agent.interview_results.delete',
    'sai_agent.sai_dashboard.view',
    'sai_agent.sai_analytics.view', 'sai_agent.sai_analytics.export',
    'sai_agent.conversation_logs.view', 'sai_agent.conversation_logs.delete',
    'sai_agent.vapi_reports.view', 'sai_agent.vapi_reports.delete',
    'sai_agent.appointment_tracking.view', 'sai_agent.appointment_tracking.edit',
    'savatar.dashboard.view',
    'savatar.create_video.view', 'savatar.create_video.create',
    'savatar.videos.view', 'savatar.videos.delete',
    'savatar.projects.view', 'savatar.projects.create', 'savatar.projects.delete',
    'saforce.overview.view',
    'saforce.customers.view', 'saforce.customers.create', 'saforce.customers.edit', 'saforce.customers.delete',
    'saforce.deals.view', 'saforce.deals.create', 'saforce.deals.edit', 'saforce.deals.delete',
    'saforce.email_marketing.view', 'saforce.email_marketing.create', 'saforce.email_marketing.delete',
    'saforce.activities.view', 'saforce.activities.create',
    'sata_miner.overview.view', 'sata_miner.overview.run',
    'sata_miner.companies.view',
    'sata_miner.results.view', 'sata_miner.results.export',
    'saliytcs.overview.view',
    'saliytcs.results.view', 'saliytcs.results.export',
    'roleplay.overview.view',
    'roleplay.scenarios.view', 'roleplay.scenarios.create', 'roleplay.scenarios.edit',
    'admin.users.view', 'admin.users.create', 'admin.users.edit', 'admin.users.delete',
    'admin.tenants.view', 'admin.tenants.manage',
    'admin.roles.view', 'admin.roles.manage',
    'admin.pricing.view', 'admin.pricing.manage',
    'settings.profile.view', 'settings.profile.edit',
    'settings.api_keys.view', 'settings.api_keys.manage',
    'settings.financial.view'
  ];

BEGIN
  FOR role_rec IN SELECT id, base_role FROM custom_roles WHERE is_system = true LOOP
    IF role_rec.base_role = 'user' THEN
      FOREACH perm_key IN ARRAY user_perms LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    ELSIF role_rec.base_role = 'admin' THEN
      FOREACH perm_key IN ARRAY admin_perms LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    ELSIF role_rec.base_role = 'superadmin' THEN
      FOREACH perm_key IN ARRAY superadmin_perms LOOP
        INSERT INTO role_permissions (role_id, permission_key, allowed)
        VALUES (role_rec.id, perm_key, true)
        ON CONFLICT (role_id, permission_key) DO NOTHING;
      END LOOP;
    END IF;
  END LOOP;
END $$;
