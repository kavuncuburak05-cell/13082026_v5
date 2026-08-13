import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { ScreenRecording, PAGE_SIZE, SIGNED_URL_DURATION_SECONDS } from '../types/screenRecording';

interface Filters {
  status?: string;
  search?: string;
  userId?: string;
}

export function useScreenRecordings() {
  const { userProfile } = useAuth();
  const [recordings, setRecordings] = useState<ScreenRecording[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);

  const fetchRecordings = useCallback(async (filters: Filters = {}, pageNum = 0) => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);

    let query = supabase
      .from('screen_recordings')
      .select('*', { count: 'exact' })
      .eq('tenant_id', userProfile.tenant_id)
      .order('created_at', { ascending: false })
      .range(pageNum * PAGE_SIZE, (pageNum + 1) * PAGE_SIZE - 1);

    if (filters.status) query = query.eq('status', filters.status);
    if (filters.userId) query = query.eq('user_id', filters.userId);
    if (filters.search) query = query.ilike('title', `%${filters.search}%`);

    const { data, error, count } = await query;

    if (error) {
      console.error('fetchRecordings error:', error);
      setRecordings([]);
      setTotalCount(0);
      setPage(pageNum);
      setLoading(false);
      return;
    }

    const rows = data ?? [];
    const userIds = Array.from(new Set(rows.map((r: any) => r.user_id).filter(Boolean)));
    let profileMap = new Map<string, { email?: string; full_name?: string }>();

    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from('user_profiles')
        .select('id, email, full_name')
        .in('id', userIds);
      if (profiles) {
        profileMap = new Map(profiles.map((p: any) => [p.id, { email: p.email, full_name: p.full_name }]));
      }
    }

    const mapped = rows.map((r: any) => {
      const profile = profileMap.get(r.user_id);
      return {
        ...r,
        user_email: profile?.email,
        user_full_name: profile?.full_name,
      };
    });

    setRecordings(mapped);
    setTotalCount(count ?? 0);
    setPage(pageNum);
    setLoading(false);
  }, [userProfile?.tenant_id]);

  const deleteRecording = async (recording: ScreenRecording) => {
    if (recording.storage_path) {
      const { error: storageError } = await supabase.storage
        .from('screen-recordings')
        .remove([recording.storage_path]);

      if (storageError) {
        throw new Error('Dosya silinemedi: ' + storageError.message);
      }
    }

    const { error } = await supabase
      .from('screen_recordings')
      .delete()
      .eq('id', recording.id);

    if (error) throw new Error('Kayit silinemedi: ' + error.message);
  };

  const getSignedUrl = async (storagePath: string): Promise<string | null> => {
    const { data, error } = await supabase.storage
      .from('screen-recordings')
      .createSignedUrl(storagePath, SIGNED_URL_DURATION_SECONDS);

    if (error) {
      console.error('createSignedUrl error:', error, 'path:', storagePath);
      return null;
    }
    return data.signedUrl;
  };

  const updateRecording = async (id: string, updates: Partial<Pick<ScreenRecording, 'title' | 'description'>>) => {
    const { error } = await supabase
      .from('screen_recordings')
      .update(updates)
      .eq('id', id);

    if (error) throw new Error(error.message);
  };

  return {
    recordings,
    loading,
    totalCount,
    page,
    fetchRecordings,
    deleteRecording,
    getSignedUrl,
    updateRecording,
    setPage,
  };
}
