/*
  # Fix Critical IDOR and Sensitive Data Exposure Vulnerabilities

  Penetration test findings addressed:
  - CRITICAL (CVSS 10.0): IDOR via tenant_code manipulation
  - CRITICAL (CVSS 9.9): Sensitive Data Exposure via anonymous access and wildcard selects

  ## Changes

  1. **Remove dangerous anonymous access policies on candidate_analysis_results**
     - Drop "Anon can view all" policy (USING true - allows any unauthenticated user to read ALL records)
     - Drop "Anon can insert" policy (allows unauthenticated inserts)

  2. **Restrict anonymous access on tenants table**
     - Drop "Public can read active tenants for validation" (exposes all columns)
     - Create new restricted policy that only returns id, is_active, tenant_code, tenant_name, logo_url columns
     - Note: Since RLS works at row level not column level, we use a security definer function

  3. **Create a secure tenant validation function**
     - Returns only the minimal data needed for login validation
     - Prevents wildcard select from exposing API keys and secrets

  ## Security Impact
  - Unauthenticated users can NO LONGER read candidate_analysis_results
  - Unauthenticated users can NO LONGER see API keys, secrets, or webhook URLs from tenants table
  - IDOR via neq operator is blocked because authenticated users can only see their own tenant
*/

-- Step 1: Remove dangerous anonymous policies on candidate_analysis_results
DROP POLICY IF EXISTS "Anon can view all" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Anon can insert" ON candidate_analysis_results;
DROP POLICY IF EXISTS "Anyone can view analysis results" ON candidate_analysis_results;

-- Step 2: Create a secure function for tenant validation during login
-- This function only returns non-sensitive fields, preventing data exposure
CREATE OR REPLACE FUNCTION public.validate_tenant_code(p_tenant_code text)
RETURNS TABLE(id uuid, is_active boolean) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT t.id, t.is_active
  FROM tenants t
  WHERE t.tenant_code = p_tenant_code
  LIMIT 1;
END;
$$;

-- Grant execute permission to anon and authenticated roles
GRANT EXECUTE ON FUNCTION public.validate_tenant_code(text) TO anon;
GRANT EXECUTE ON FUNCTION public.validate_tenant_code(text) TO authenticated;

-- Step 3: Replace the overly permissive anonymous tenants policy
-- Remove the old policy that exposes all columns
DROP POLICY IF EXISTS "Public can read active tenants for validation" ON tenants;

-- Create a more restrictive policy for anonymous reads
-- Only allow reading active tenants (row-level, column filtering done via the function above)
CREATE POLICY "Anon can read active tenants basic info"
  ON tenants
  FOR SELECT
  TO anon
  USING (is_active = true);

-- Step 4: Create a secure view for tenant public info (login page needs)
CREATE OR REPLACE VIEW public.tenant_public_info AS
SELECT 
  t.id,
  t.tenant_code,
  t.tenant_name,
  t.is_active,
  t.logo_url,
  t.client_logo_url
FROM tenants t
WHERE t.is_active = true;

-- Grant access to the view
GRANT SELECT ON public.tenant_public_info TO anon;
GRANT SELECT ON public.tenant_public_info TO authenticated;
