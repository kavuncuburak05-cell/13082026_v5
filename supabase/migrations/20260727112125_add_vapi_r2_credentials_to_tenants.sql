DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'vapi_r2_access_key_id'
  ) THEN
    ALTER TABLE public.tenants ADD COLUMN vapi_r2_access_key_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'vapi_r2_secret_access_key'
  ) THEN
    ALTER TABLE public.tenants ADD COLUMN vapi_r2_secret_access_key text;
  END IF;
END $$;