
-- Storage policies for screen-recordings bucket
CREATE POLICY "authenticated_upload_screen_recordings" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'screen-recordings'
    AND (storage.foldername(name))[1] = (SELECT tenant_id::text FROM public.user_profiles WHERE id = auth.uid())
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY "authenticated_select_screen_recordings" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'screen-recordings'
    AND (storage.foldername(name))[1] = (SELECT tenant_id::text FROM public.user_profiles WHERE id = auth.uid())
  );

CREATE POLICY "authenticated_delete_screen_recordings" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'screen-recordings'
    AND (storage.foldername(name))[1] = (SELECT tenant_id::text FROM public.user_profiles WHERE id = auth.uid())
    AND (
      (storage.foldername(name))[2] = auth.uid()::text
      OR (SELECT role FROM public.user_profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
    )
  );
