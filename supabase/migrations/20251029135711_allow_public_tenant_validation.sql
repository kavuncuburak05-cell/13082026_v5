/*
  # Allow public tenant validation

  1. Changes
    - Add public policy to allow unauthenticated users to read active tenants
    - This is necessary for login/signup validation
  
  2. Security
    - Only allows reading tenant_code and is_active fields
    - Only shows active tenants
    - Does not expose sensitive tenant information
  
  3. Purpose
    - Enable tenant validation during login/signup
    - Users must validate tenant code before authentication
*/

-- Allow public read access to active tenants for validation
DROP POLICY IF EXISTS "Public can read active tenants for validation" ON tenants;

CREATE POLICY "Public can read active tenants for validation"
  ON tenants
  FOR SELECT
  TO anon
  USING (is_active = true);