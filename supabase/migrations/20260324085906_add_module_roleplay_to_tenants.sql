/*
  # Add RolePlay Module to Tenants

  1. Modified Tables
    - `tenants`
      - Added `module_roleplay` (boolean, default false) - Controls access to the RolePlay training module

  2. Description
    - RolePlay is the 5th product module in the platform
    - It will be used for interactive role-play training scenarios
    - Disabled by default for all tenants until explicitly enabled
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tenants' AND column_name = 'module_roleplay'
  ) THEN
    ALTER TABLE tenants ADD COLUMN module_roleplay boolean DEFAULT false;
  END IF;
END $$;