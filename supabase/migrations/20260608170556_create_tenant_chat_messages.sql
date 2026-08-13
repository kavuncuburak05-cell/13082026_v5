
CREATE TABLE IF NOT EXISTS public.tenant_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tenant_chat_messages_tenant_created ON public.tenant_chat_messages(tenant_id, created_at DESC);

ALTER TABLE public.tenant_chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_tenant_chat" ON public.tenant_chat_messages
  FOR SELECT TO authenticated
  USING (
    tenant_id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "insert_own_tenant_chat" ON public.tenant_chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND tenant_id = (SELECT tenant_id FROM public.user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "delete_own_chat_message" ON public.tenant_chat_messages
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.tenant_chat_messages;
