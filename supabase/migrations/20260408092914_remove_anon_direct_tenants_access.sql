/*
  # Remove Direct Anonymous Access to Tenants Table

  1. Changes
    - Remove the anonymous SELECT policy on tenants table
    - Anonymous users should use `validate_tenant_code()` RPC or `tenant_public_info` view instead
    - This prevents anonymous users from querying tenants table directly with wildcard selects

  2. Security Impact
    - Prevents IDOR via tenant_code manipulation (neq operator attack)
    - Prevents wildcard select exposing API keys, secrets, webhook URLs
    - All anonymous tenant lookups go through controlled functions/views
*/

DROP POLICY IF EXISTS "Anon can read active tenants basic info" ON tenants;
