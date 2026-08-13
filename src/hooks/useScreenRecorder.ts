import { useState, useRef, useCallback, useEffect } from 'react';
import { MAX_RECORDING_DURATION_SECONDS } from '../types/screenRecording';

interface UseScreenRecorderReturn {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  error: string | null;
  blob: Blob | null;
  audioBlob: Blob | null;
  mimeType: string;
  audioMimeType: string;
  isSupported: boolean;
  startRecording: (options: { screenAudio: boolean; microphone: boolean }) => Promise<void>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  stopRecording: () => void;
  resetRecording: () => void;
}

function getSupportedMimeType(): string {
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'video/webm';
}

function getSupportedAudioMimeType(): string {
  const types = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'audio/webm';
}

export function useScreenRecorder(): UseScreenRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [mimeType, setMimeType] = useState('video/webm');
  const [audioMimeType, setAudioMimeType] = useState('audio/webm');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedDurationRef = useRef<number>(0);
  const pauseStartRef = useRef<number>(0);
  const streamsRef = useRef<MediaStream[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);

  const isSupported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamsRef.current.forEach(stream => {
      stream.getTracks().forEach(track => track.stop());
    });
    streamsRef.current = [];
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }
    audioContextRef.current = null;
    mediaRecorderRef.current = null;
    audioRecorderRef.current = null;
    chunksRef.current = [];
    audioChunksRef.current = [];
  }, []);

  useEffect(() => {
    return cleanup;
  }, [cleanup]);

  useEffect(() => {
    if (isRecording && !isPaused) {
      const handler = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = 'Aktif kayit var. Sayfayi kapatmak istediginize emin misiniz?';
      };
      window.addEventListener('beforeunload', handler);
      return () => window.removeEventListener('beforeunload', handler);
    }
  }, [isRecording, isPaused]);

  const startRecording = async (options: { screenAudio: boolean; microphone: boolean }) => {
    setError(null);
    setBlob(null);
    setDuration(0);
    pausedDurationRef.current = 0;

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: options.screenAudio,
      });
      streamsRef.current.push(displayStream);

      let micStream: MediaStream | null = null;
      if (options.microphone) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          streamsRef.current.push(micStream);
        } catch (micErr) {
          console.warn('Mikrofon erisimi reddedildi, sadece ekran sesi kullanilacak:', micErr);
        }
      }

      const displayAudioTracks = displayStream.getAudioTracks();
      const micAudioTracks = micStream?.getAudioTracks() ?? [];

      let mixedAudioTrack: MediaStreamTrack | null = null;

      if (displayAudioTracks.length > 0 && micAudioTracks.length > 0) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx: AudioContext = new AudioCtx();
        audioContextRef.current = ctx;

        const destination = ctx.createMediaStreamDestination();

        const displaySource = ctx.createMediaStreamSource(new MediaStream(displayAudioTracks));
        const displayGain = ctx.createGain();
        displayGain.gain.value = 1.0;
        displaySource.connect(displayGain).connect(destination);

        const micSource = ctx.createMediaStreamSource(new MediaStream(micAudioTracks));
        const micGain = ctx.createGain();
        micGain.gain.value = 1.0;
        micSource.connect(micGain).connect(destination);

        mixedAudioTrack = destination.stream.getAudioTracks()[0] ?? null;
      } else if (displayAudioTracks.length > 0) {
        mixedAudioTrack = displayAudioTracks[0];
      } else if (micAudioTracks.length > 0) {
        mixedAudioTrack = micAudioTracks[0];
      }

      const combinedTracks: MediaStreamTrack[] = [
        ...displayStream.getVideoTracks(),
      ];
      if (mixedAudioTrack) combinedTracks.push(mixedAudioTrack);
      const combinedStream = new MediaStream(combinedTracks);

      const mime = getSupportedMimeType();
      setMimeType(mime);

      const recorder = new MediaRecorder(combinedStream, {
        mimeType: mime,
        audioBitsPerSecond: 128000,
        videoBitsPerSecond: 2_500_000,
      });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      // Start audio-only recorder in parallel if there's an audio track
      if (mixedAudioTrack) {
        const audioOnlyStream = new MediaStream([mixedAudioTrack.clone()]);
        const aMime = getSupportedAudioMimeType();
        setAudioMimeType(aMime);
        const audioRecorder = new MediaRecorder(audioOnlyStream, {
          mimeType: aMime,
          audioBitsPerSecond: 128000,
        });
        audioRecorderRef.current = audioRecorder;
        audioChunksRef.current = [];

        audioRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        audioRecorder.onstop = () => {
          const audioRecordedBlob = new Blob(audioChunksRef.current, { type: aMime });
          setAudioBlob(audioRecordedBlob);
          audioOnlyStream.getTracks().forEach(t => t.stop());
        };
      }

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const recordedBlob = new Blob(chunksRef.current, { type: mime });
        setBlob(recordedBlob);
        // Stop audio recorder too
        if (audioRecorderRef.current && audioRecorderRef.current.state !== 'inactive') {
          audioRecorderRef.current.stop();
        }
        setIsRecording(false);
        setIsPaused(false);
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        streamsRef.current.forEach(s => s.getTracks().forEach(t => t.stop()));
        streamsRef.current = [];
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close().catch(() => {});
        }
        audioContextRef.current = null;
      };

      displayStream.getVideoTracks()[0].onended = () => {
        if (mediaRecorderRef.current?.state !== 'inactive') {
          mediaRecorderRef.current?.stop();
        }
      };

      recorder.start(1000);
      audioRecorderRef.current?.start(1000);
      setIsRecording(true);
      startTimeRef.current = Date.now();

      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current - pausedDurationRef.current) / 1000);
        setDuration(elapsed);
        if (elapsed >= MAX_RECORDING_DURATION_SECONDS) {
          mediaRecorderRef.current?.stop();
        }
      }, 1000);

    } catch (err: any) {
      cleanup();
      if (err.name === 'NotAllowedError') {
        setError('Ekran paylasim izni reddedildi.');
      } else if (err.name === 'NotSupportedError') {
        setError('Bu tarayici ekran kaydini desteklemiyor.');
      } else {
        setError(err.message || 'Kayit baslatilamadi.');
      }
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.pause();
      if (audioRecorderRef.current?.state === 'recording') audioRecorderRef.current.pause();
      setIsPaused(true);
      pauseStartRef.current = Date.now();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current?.state === 'paused') {
      pausedDurationRef.current += Date.now() - pauseStartRef.current;
      mediaRecorderRef.current.resume();
      if (audioRecorderRef.current?.state === 'paused') audioRecorderRef.current.resume();
      setIsPaused(false);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current - pausedDurationRef.current) / 1000);
        setDuration(elapsed);
        if (elapsed >= MAX_RECORDING_DURATION_SECONDS) {
          mediaRecorderRef.current?.stop();
        }
      }, 1000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const resetRecording = () => {
    setBlob(null);
    setAudioBlob(null);
    setDuration(0);
    setError(null);
    setIsRecording(false);
    setIsPaused(false);
  };

  return {
    isRecording,
    isPaused,
    duration,
    error,
    blob,
    audioBlob,
    mimeType,
    audioMimeType,
    isSupported,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    resetRecording,
  };
}
