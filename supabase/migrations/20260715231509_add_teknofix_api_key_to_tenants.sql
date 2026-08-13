-- Add TeknoFix API key column to tenants table so the teknofix-trigger-call
-- edge function can read the per-tenant credential instead of a global secret.

ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS teknofix_api_key text;
