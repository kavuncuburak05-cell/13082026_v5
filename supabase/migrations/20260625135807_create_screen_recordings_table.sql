
-- Create screen_recordings table
CREATE TABLE IF NOT EXISTS public.screen_recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  session_id uuid NULL,
  title text NOT NULL,
  description text NULL,
  storage_path text NULL,
  mime_type text NULL,
  duration_seconds integer DEFAULT 0,
  file_size_bytes bigint DEFAULT 0,
  status text NOT NULL DEFAULT 'recording',
  has_screen_audio boolean DEFAULT false,
  has_microphone_audio boolean DEFAULT false,
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT screen_recordings_status_check CHECK (status IN ('recording', 'processing', 'uploading', 'completed', 'failed', 'cancelled'))
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_screen_recordings_tenant_id ON public.screen_recordings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_screen_recordings_user_id ON public.screen_recordings(user_id);
CREATE INDEX IF NOT EXISTS idx_screen_recordings_session_id ON public.screen_recordings(session_id);
CREATE INDEX IF NOT EXISTS idx_screen_recordings_status ON public.screen_recordings(status);
CREATE INDEX IF NOT EXISTS idx_screen_recordings_created_at ON public.screen_recordings(created_at DESC);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_screen_recordings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_screen_recordings_updated_at
  BEFORE UPDATE ON public.screen_recordings
  FOR EACH ROW
  EXECUTE FUNCTION update_screen_recordings_updated_at();

-- Enable RLS
ALTER TABLE public.screen_recordings ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Select: users see own recordings; admin/superadmin see tenant recordings
CREATE POLICY "select_own_screen_recordings" ON public.screen_recordings
  FOR SELECT TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
    AND (
      user_id = auth.uid()
      OR (SELECT role FROM public.user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

-- Insert: users can create own recordings
CREATE POLICY "insert_own_screen_recordings" ON public.screen_recordings
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
  );

-- Update: users can update own recordings
CREATE POLICY "update_own_screen_recordings" ON public.screen_recordings
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND tenant_id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
  )
  WITH CHECK (
    user_id = auth.uid()
    AND tenant_id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
  );

-- Delete: users delete own; admin/superadmin delete tenant
CREATE POLICY "delete_screen_recordings" ON public.screen_recordings
  FOR DELETE TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
    AND (
      user_id = auth.uid()
      OR (SELECT role FROM public.user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );

-- Add module_sarecorder to tenants if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tenants' AND column_name = 'module_sarecorder') THEN
    ALTER TABLE public.tenants ADD COLUMN module_sarecorder boolean DEFAULT false;
  END IF;
END $$;
