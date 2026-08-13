/*
  # Add Missing Indexes and Security Enhancements

  1. Performance Improvements
    - Verify indexes exist for foreign keys on candidates.portal_id
    - Verify indexes exist for foreign keys on scraper_logs.portal_id
    - These indexes already exist in the initial migration but we ensure they're present

  2. Security Notes
    - Leaked password protection must be enabled through Supabase Dashboard
    - This setting cannot be configured via SQL migrations
    - Navigate to: Authentication > Policies > Enable "Check for breached passwords"
*/

-- Ensure indexes exist for foreign keys (idempotent operation)
CREATE INDEX IF NOT EXISTS idx_candidates_portal_id ON candidates(portal_id);
CREATE INDEX IF NOT EXISTS idx_scraper_logs_portal_id ON scraper_logs(portal_id);

-- Add comment about password protection requirement
COMMENT ON SCHEMA public IS 'SECURITY NOTE: Enable leaked password protection in Supabase Dashboard under Authentication > Policies';
