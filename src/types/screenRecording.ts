export interface ScreenRecording {
  id: string;
  tenant_id: string;
  user_id: string;
  session_id: string | null;
  title: string;
  description: string | null;
  storage_path: string | null;
  mime_type: string | null;
  duration_seconds: number;
  file_size_bytes: number;
  status: RecordingStatus;
  has_screen_audio: boolean;
  has_microphone_audio: boolean;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  user_email?: string;
  user_full_name?: string;
}

export type RecordingStatus = 'recording' | 'processing' | 'uploading' | 'completed' | 'failed' | 'cancelled';

export interface RecordingConfig {
  title: string;
  description: string;
  sessionId: string;
  includeScreenAudio: boolean;
  includeMicrophone: boolean;
}

export const MAX_RECORDING_DURATION_SECONDS = 3600;
export const MAX_FILE_SIZE_BYTES = 1073741824;
export const SIGNED_URL_DURATION_SECONDS = 900;
export const PAGE_SIZE = 20;
