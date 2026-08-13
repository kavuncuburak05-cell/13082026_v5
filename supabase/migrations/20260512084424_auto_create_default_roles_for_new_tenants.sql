/*
  # Auto-create default roles for new tenants

  1. Changes
    - Creates a trigger function `handle_new_tenant_roles` that automatically
      inserts 3 default system roles (Super Yonetici, Yonetici, Kullanici) 
      when a new tenant is created
    - Attaches the trigger to the `tenants` table on INSERT

  2. Purpose
    - Ensures every new tenant has the standard role set available immediately
    - Prevents the "no roles" issue when selecting a tenant in Role Management
*/

CREATE OR REPLACE FUNCTION public.handle_new_tenant_roles()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.custom_roles (tenant_id, name, description, base_role, is_system, color)
  VALUES
    (NEW.id, 'Süper Yönetici', 'Tam yetkili sistem yöneticisi', 'superadmin', true, 'red'),
    (NEW.id, 'Yönetici', 'Tenant yöneticisi', 'admin', true, 'amber'),
    (NEW.id, 'Kullanıcı', 'Standart kullanıcı', 'user', true, 'blue');
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_tenant_created_add_roles'
  ) THEN
    CREATE TRIGGER on_tenant_created_add_roles
      AFTER INSERT ON public.tenants
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_tenant_roles();
  END IF;
END $$;
