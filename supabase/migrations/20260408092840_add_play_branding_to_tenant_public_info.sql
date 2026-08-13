/*
  # Add Play Branding Fields to Tenant Public Info View

  1. Changes
    - Updates the `tenant_public_info` view to include play branding fields
    - These fields are needed by the PlayLogin page for unauthenticated access
    - All fields are non-sensitive (logos, backgrounds, video URLs)

  2. Security
    - No sensitive data (API keys, secrets, webhooks) is exposed
    - View only returns branding/display fields
*/

CREATE OR REPLACE VIEW public.tenant_public_info AS
SELECT 
  t.id,
  t.tenant_code,
  t.tenant_name,
  t.is_active,
  t.logo_url,
  t.client_logo_url,
  t.play_background_url,
  t.play_logo_url,
  t.play_video_url
FROM tenants t
WHERE t.is_active = true;
