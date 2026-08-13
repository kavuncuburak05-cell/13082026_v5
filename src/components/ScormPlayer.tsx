import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Maximize2, Minimize2, ExternalLink, Loader2, AlertCircle, RefreshCw, Clock, CheckCircle2 } from 'lucide-react';

interface ProgressInfo {
  watchedSeconds: number;
  totalSeconds: number;
  currentPct: number;
  isCompleted: boolean;
  saving: boolean;
  formatDuration: (sec: number) => string;
  tr: boolean;
}

interface ScormPlayerProps {
  url: string;
  title: string;
  onClose: () => void;
  progressInfo?: ProgressInfo;
}

function getStoragePath(originalUrl: string): string | null {
  const marker = '/storage/v1/object/public/scorm-packages/';
  const idx = originalUrl.indexOf(marker);
  if (idx === -1) return null;
  return originalUrl.substring(idx + marker.length);
}

export default function ScormPlayer({ url, title, onClose, progressInfo }: ScormPlayerProps) {
  const [fullscreen, setFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const cleanup = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadContent() {
      try {
        const storagePath = getStoragePath(url);
        if (!storagePath) {
          setError('Gecersiz SCORM URL');
          setLoading(false);
          return;
        }

        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const proxyUrl = `${supabaseUrl}/functions/v1/scorm-proxy?path=${encodeURIComponent(storagePath)}`;

        const res = await fetch(proxyUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const html = await res.text();
        if (cancelled) return;

        cleanup();

        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        blobUrlRef.current = blobUrl;

        if (iframeRef.current) {
          iframeRef.current.src = blobUrl;
        }
      } catch {
        if (!cancelled) {
          setError('SCORM paketi yuklenemedi');
          setLoading(false);
        }
      }
    }

    loadContent();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [url, cleanup]);

  const handleRetry = () => {
    setError('');
    setLoading(true);
    cleanup();

    const storagePath = getStoragePath(url);
    if (!storagePath) return;

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const proxyUrl = `${supabaseUrl}/functions/v1/scorm-proxy?path=${encodeURIComponent(storagePath)}`;

    fetch(proxyUrl)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then(html => {
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        blobUrlRef.current = blobUrl;
        if (iframeRef.current) {
          iframeRef.current.src = blobUrl;
        }
      })
      .catch(() => {
        setError('SCORM paketi yuklenemedi');
        setLoading(false);
      });
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center ${fullscreen ? '' : 'p-4 md:p-8'}`}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300 ${
        fullscreen ? 'w-full h-full rounded-none' : 'w-full max-w-6xl h-[85vh]'
      }`}>
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
            <h3 className="text-sm font-semibold truncate">{title}</h3>
            <span className="text-[10px] font-bold bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded-full border border-sky-500/30 flex-shrink-0">
              SCORM
            </span>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={handleRetry}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Yeniden yukle"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Yeni sekmede ac"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              onClick={() => setFullscreen(!fullscreen)}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-red-500/20 hover:text-red-300 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 relative bg-white">
          {loading && !error && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-50 z-10">
              <div className="text-center">
                <Loader2 className="w-10 h-10 text-teal-500 animate-spin mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-600">SCORM paketi yukleniyor...</p>
              </div>
            </div>
          )}
          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-50 z-10">
              <div className="text-center">
                <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-600 mb-4">{error}</p>
                <button
                  onClick={handleRetry}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  Tekrar Dene
                </button>
              </div>
            </div>
          )}
          <iframe
            ref={iframeRef}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; microphone; screen-wake-lock; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => setLoading(false)}
          />
        </div>

        {progressInfo && (
          <div className="flex-shrink-0 px-4 py-3 bg-slate-800 border-t border-slate-700 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {progressInfo.formatDuration(progressInfo.watchedSeconds)}
                  {progressInfo.totalSeconds > 0 && ` / ${progressInfo.formatDuration(progressInfo.totalSeconds)}`}
                </span>
              </div>
              {progressInfo.isCompleted && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/20 rounded-md">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[10px] font-bold text-emerald-300">{progressInfo.tr ? 'Tamamlandi' : 'Completed'}</span>
                </div>
              )}
              {progressInfo.saving && <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-400" />}
            </div>
            <div className="flex items-center gap-3 flex-1 max-w-xs">
              <div className="flex-1 h-2 bg-slate-600 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${progressInfo.isCompleted ? 'bg-emerald-500' : 'bg-gradient-to-r from-teal-500 to-emerald-500'}`}
                  style={{ width: `${Math.min(progressInfo.currentPct, 100)}%` }}
                />
              </div>
              <span className="text-xs font-bold text-teal-400">{Math.round(progressInfo.currentPct)}%</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
