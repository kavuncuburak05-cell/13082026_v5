/*
  # Add Tenant Module Permissions

  1. Changes
    - Add module permission columns to tenants table
    - Each module can be enabled/disabled per tenant
    - Admin can control which modules each tenant can access

  2. Modules
    - `module_sanalyzer` - CV Analyzer module access
    - `module_savatar` - Video Avatar module access
    - `module_sai_agent` - AI Agent module access
    - `module_saforce` - CRM module access
    - `module_sata_miner` - Data Miner module access
    - `module_saliytcs` - Analytics module access

  3. Security
    - Only superadmin and admin can modify module permissions
    - Default all modules enabled for existing tenants
*/

-- Add module permission columns to tenants table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'module_sanalyzer'
  ) THEN
    ALTER TABLE tenants 
    ADD COLUMN module_sanalyzer BOOLEAN DEFAULT true,
    ADD COLUMN module_savatar BOOLEAN DEFAULT true,
    ADD COLUMN module_sai_agent BOOLEAN DEFAULT true,
    ADD COLUMN module_saforce BOOLEAN DEFAULT true,
    ADD COLUMN module_sata_miner BOOLEAN DEFAULT true,
    ADD COLUMN module_saliytcs BOOLEAN DEFAULT true;
  END IF;
END $$;

-- Update existing tenants to have all modules enabled by default
UPDATE tenants
SET 
  module_sanalyzer = COALESCE(module_sanalyzer, true),
  module_savatar = COALESCE(module_savatar, true),
  module_sai_agent = COALESCE(module_sai_agent, true),
  module_saforce = COALESCE(module_saforce, true),
  module_sata_miner = COALESCE(module_sata_miner, true),
  module_saliytcs = COALESCE(module_saliytcs, true)
WHERE 
  module_sanalyzer IS NULL 
  OR module_savatar IS NULL
  OR module_sai_agent IS NULL
  OR module_saforce IS NULL
  OR module_sata_miner IS NULL
  OR module_saliytcs IS NULL;

-- Add function to get tenant module permissions
CREATE OR REPLACE FUNCTION get_tenant_module_permissions(tenant_uuid UUID)
RETURNS TABLE (
  module_sanalyzer BOOLEAN,
  module_savatar BOOLEAN,
  module_sai_agent BOOLEAN,
  module_saforce BOOLEAN,
  module_sata_miner BOOLEAN,
  module_saliytcs BOOLEAN
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    t.module_sanalyzer,
    t.module_savatar,
    t.module_sai_agent,
    t.module_saforce,
    t.module_sata_miner,
    t.module_saliytcs
  FROM tenants t
  WHERE t.id = tenant_uuid;
END;
$$;
