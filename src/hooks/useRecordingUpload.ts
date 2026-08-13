import { useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { MAX_FILE_SIZE_BYTES } from '../types/screenRecording';

interface UploadResult {
  storagePath: string;
  fileSize: number;
}

export function useRecordingUpload() {
  const { user, userProfile } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef(false);

  const upload = async (
    blob: Blob,
    recordingId: string,
    mimeType: string,
    durationSeconds = 0,
    audioBlob?: Blob | null,
    audioMimeType?: string,
  ): Promise<UploadResult | null> => {
    if (!user || !userProfile?.tenant_id) {
      setError('Kullanici bilgisi bulunamadi.');
      return null;
    }

    if (blob.size > MAX_FILE_SIZE_BYTES) {
      setError('Dosya boyutu limiti asildi (maks 1 GB).');
      return null;
    }

    setUploading(true);
    setProgress(0);
    setError(null);
    abortRef.current = false;

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const ext = mimeType.includes('webm') ? 'webm' : 'mp4';
    const basePath = `${userProfile.tenant_id}/${user.id}/${year}/${month}`;
    const storagePath = `${basePath}/${recordingId}.${ext}`;
    const audioExt = audioMimeType?.includes('ogg') ? 'ogg' : 'webm';
    const audioStoragePath = `${basePath}/${recordingId}_audio.${audioExt}`;

    try {
      await supabase
        .from('screen_recordings')
        .update({ status: 'uploading' })
        .eq('id', recordingId);

      const { error: uploadError } = await supabase.storage
        .from('screen-recordings')
        .upload(storagePath, blob, {
          contentType: mimeType,
          upsert: false,
        });

      if (abortRef.current) {
        await supabase.storage.from('screen-recordings').remove([storagePath]);
        setUploading(false);
        return null;
      }

      if (uploadError) {
        await supabase
          .from('screen_recordings')
          .update({ status: 'failed' })
          .eq('id', recordingId);
        throw uploadError;
      }

      // Upload audio-only file alongside video (for AI analysis)
      if (audioBlob && audioBlob.size > 0) {
        await supabase.storage
          .from('screen-recordings')
          .upload(audioStoragePath, audioBlob, {
            contentType: audioMimeType || 'audio/webm',
            upsert: false,
          });
      }

      setProgress(100);

      await supabase
        .from('screen_recordings')
        .update({
          status: 'completed',
          storage_path: storagePath,
          mime_type: mimeType,
          file_size_bytes: blob.size,
          duration_seconds: durationSeconds,
          completed_at: new Date().toISOString(),
        })
        .eq('id', recordingId);

      setUploading(false);
      return { storagePath, fileSize: blob.size };
    } catch (err: any) {
      setError(err.message || 'Yukleme basarisiz oldu.');
      setUploading(false);
      return null;
    }
  };

  const cancelUpload = () => {
    abortRef.current = true;
  };

  return {
    uploading,
    progress,
    error,
    upload,
    cancelUpload,
  };
}
