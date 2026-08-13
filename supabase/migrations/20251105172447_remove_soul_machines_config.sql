/*
  # Remove Soul Machines Configuration

  1. Changes
    - Drop soul_machines_api_key column from tenants table
    - Drop soul_machines_persona_id column from tenants table
    - Drop soul_machines_server_url column from tenants table

  2. Notes
    - This removes all Soul Machines related configuration from the database
*/

ALTER TABLE tenants DROP COLUMN IF EXISTS soul_machines_api_key;
ALTER TABLE tenants DROP COLUMN IF EXISTS soul_machines_persona_id;
ALTER TABLE tenants DROP COLUMN IF EXISTS soul_machines_server_url;
