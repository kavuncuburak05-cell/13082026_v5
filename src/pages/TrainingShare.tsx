import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Video, Music, FileText, Play, Loader2, AlertCircle, Clock, Tag, ExternalLink } from 'lucide-react';

interface SharedVideo {
  id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string;
  category: string;
  media_type: string;
  duration_seconds: number;
  tags: string[];
  created_at: string;
}

function getYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

function getVimeoId(url: string): string | null {
  const m = url.match(/vimeo\.com\/(\d+)/);
  return m ? m[1] : null;
}

function getEmbedUrl(url: string): string | null {
  const ytId = getYouTubeId(url);
  if (ytId) return `https://www.youtube.com/embed/${ytId}?rel=0`;
  const vimeoId = getVimeoId(url);
  if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;
  return null;
}

function isDirectVideo(url: string): boolean {
  return /\.(mp4|webm|mov|avi|mkv|ogv)(\?|$)/i.test(url);
}

function formatDuration(sec: number): string {
  if (!sec) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const CATEGORY_LABELS: Record<string, string> = {
  sales: 'Sales',
  customer_service: 'Customer Service',
  communication: 'Communication',
  negotiation: 'Negotiation',
  leadership: 'Leadership',
  conflict_resolution: 'Conflict Resolution',
  onboarding: 'Onboarding',
  product_training: 'Product Training',
  other: 'Other',
};

export default function TrainingShare() {
  const { token } = useParams<{ token: string }>();
  const [video, setVideo] = useState<SharedVideo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!token) { setNotFound(true); setLoading(false); return; }
    loadVideo(token);
  }, [token]);

  const loadVideo = async (shareToken: string) => {
    const { data, error } = await supabase
      .from('training_videos')
      .select('id, title, description, video_url, thumbnail_url, category, media_type, duration_seconds, tags, created_at')
      .eq('share_token', shareToken)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !data) {
      setNotFound(true);
    } else {
      setVideo(data);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-sky-500 animate-spin" />
      </div>
    );
  }

  if (notFound || !video) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center px-6">
          <AlertCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-700 mb-2">Training Not Found</h1>
          <p className="text-sm text-slate-500">This training link may have expired or is no longer available.</p>
        </div>
      </div>
    );
  }

  const mediaType = video.media_type || 'video';
  const embedUrl = getEmbedUrl(video.video_url);
  const directVideo = isDirectVideo(video.video_url);
  const isAudio = mediaType === 'audio';
  const isDocument = mediaType === 'document';
  const MediaIcon = isAudio ? Music : isDocument ? FileText : Video;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          {/* Media Player */}
          <div className="relative aspect-video bg-slate-900">
            {playing && embedUrl ? (
              <iframe
                src={embedUrl}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : playing && directVideo ? (
              <video src={video.video_url} className="w-full h-full" controls autoPlay />
            ) : playing && isAudio ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 p-6">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-500 to-emerald-400 flex items-center justify-center mb-6 animate-pulse">
                  <Music className="w-12 h-12 text-white" />
                </div>
                <audio src={video.video_url} controls autoPlay className="w-full max-w-md" />
              </div>
            ) : isDocument ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                <FileText className="w-16 h-16 text-slate-400 mb-4" />
                <a
                  href={video.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-medium flex items-center gap-2 transition-colors"
                >
                  <ExternalLink className="w-5 h-5" />
                  Open Document
                </a>
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center cursor-pointer group" onClick={() => setPlaying(true)}>
                {video.thumbnail_url ? (
                  <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                    <MediaIcon className="w-16 h-16 text-slate-600" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors flex items-center justify-center">
                  <div className="w-20 h-20 rounded-full bg-white/90 flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform">
                    <Play className="w-8 h-8 text-slate-900 ml-1" />
                  </div>
                </div>
                {video.duration_seconds > 0 && (
                  <div className="absolute bottom-4 right-4 px-3 py-1 bg-black/70 rounded-lg text-sm text-white font-medium">
                    {formatDuration(video.duration_seconds)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Content */}
          <div className="p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 mb-4">
              <h1 className="text-2xl font-bold text-slate-900 leading-tight">{video.title}</h1>
              <span className="px-3 py-1 bg-sky-100 text-sky-700 rounded-full text-xs font-bold flex-shrink-0">
                {CATEGORY_LABELS[video.category] || video.category}
              </span>
            </div>

            {video.description && (
              <p className="text-slate-600 leading-relaxed mb-4">{video.description}</p>
            )}

            <div className="flex items-center gap-4 text-sm text-slate-400 mb-4">
              {video.duration_seconds > 0 && (
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  {formatDuration(video.duration_seconds)}
                </span>
              )}
              <span>{new Date(video.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>

            {video.tags && video.tags.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Tag className="w-4 h-4 text-slate-400" />
                {video.tags.map((tag, i) => (
                  <span key={i} className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-medium border border-slate-200">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          Powered by ixPlay Academy
        </p>
      </div>
    </div>
  );
}
