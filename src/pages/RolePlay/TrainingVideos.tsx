import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Video, Plus, Search, Trash2, Pencil, Save, X, Loader2,
  Play, Clock, Upload, ExternalLink, AlertCircle, Eye, EyeOff,
  Music, FileText, Pause, Volume2, HardDrive, Link2, Tag,
  Bot, FileUp, CheckCircle2, Package, BookOpen, Image as ImageIcon,
  Webhook, Copy, Share2
} from 'lucide-react';
import ScormPlayer from '../../components/ScormPlayer';

interface TrainingVideo {
  id: string;
  tenant_id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string;
  category: string;
  media_type: string;
  duration_seconds: number;
  uploaded_by: string;
  is_active: boolean;
  sort_order: number;
  agent_id: string | null;
  tags: string[];
  file_path: string;
  file_size_bytes: number;
  scorm_entry_file: string;
  scorm_status: string;
  share_token: string;
  created_at: string;
  updated_at: string;
}

interface Agent {
  id: string;
  name: string;
  name_tr: string | null;
  scenario_category: string | null;
}

const CATEGORIES = [
  { key: 'sales', tr: 'Satis', en: 'Sales' },
  { key: 'customer-service', tr: 'Musteri Hizmetleri', en: 'Customer Service' },
  { key: 'communication', tr: 'Iletisim', en: 'Communication' },
  { key: 'negotiation', tr: 'Muzakere', en: 'Negotiation' },
  { key: 'leadership', tr: 'Liderlik', en: 'Leadership' },
  { key: 'conflict-resolution', tr: 'Catisma Cozumu', en: 'Conflict Resolution' },
  { key: 'onboarding', tr: 'Ise Alistirma', en: 'Onboarding' },
  { key: 'product-training', tr: 'Urun Egitimi', en: 'Product Training' },
  { key: 'other', tr: 'Diger', en: 'Other' },
];

const MEDIA_TYPES = [
  { key: 'video', tr: 'Video', en: 'Video', icon: Video },
  { key: 'audio', tr: 'Ses Dosyasi', en: 'Audio File', icon: Music },
  { key: 'document', tr: 'Dokuman', en: 'Document', icon: FileText },
  { key: 'scorm', tr: 'SCORM Paketi', en: 'SCORM Package', icon: Package },
];

const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  video: ['.mp4', '.webm', '.mov', '.avi', '.mkv', '.ogv'],
  audio: ['.mp3', '.wav', '.ogg', '.aac', '.m4a', '.flac', '.wma'],
  document: ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt'],
  scorm: ['.zip'],
};

function detectMediaType(url: string): string {
  const lower = url.toLowerCase();
  if (/\.(mp3|wav|ogg|aac|m4a|flac|wma|webm)(\?|$)/.test(lower)) return 'audio';
  if (/\.(pdf|doc|docx|ppt|pptx|xls|xlsx|txt)(\?|$)/.test(lower)) return 'document';
  return 'video';
}

function getYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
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
  if (ytId) return `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`;
  const vimeoId = getVimeoId(url);
  if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}?autoplay=1`;
  return null;
}

function isDirectVideo(url: string): boolean {
  return /\.(mp4|webm|mov|avi|mkv|ogv)(\?|$)/i.test(url);
}

function getYouTubeThumbnail(url: string): string | null {
  const id = getYouTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

function formatFileSize(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export default function TrainingVideos() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';
  const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

  const [videos, setVideos] = useState<TrainingVideo[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [showWebhookConfig, setShowWebhookConfig] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [mediaFilter, setMediaFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [scormPlayingVideo, setScormPlayingVideo] = useState<TrainingVideo | null>(null);

  const [quizzes, setQuizzes] = useState<{ id: string; title: string }[]>([]);
  const [videoQuizzes, setVideoQuizzes] = useState<Record<string, string[]>>({});
  const [form, setForm] = useState({
    title: '',
    description: '',
    video_url: '',
    thumbnail_url: '',
    category: 'sales',
    media_type: 'video',
    duration_seconds: 0,
    is_active: true,
    agent_ids: [] as string[],
    quiz_ids: [] as string[],
    tags: '',
    file_path: '',
    file_size_bytes: 0,
  });
  const [videoScenarios, setVideoScenarios] = useState<Record<string, string[]>>({});

  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (userProfile?.tenant_id) fetchData();
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    const hasProcessing = videos.some(v => v.scorm_status === 'processing');
    if (!hasProcessing) return;
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [videos]);

  const fetchData = async () => {
    if (!userProfile?.tenant_id) return;
    setLoading(true);
    try {
      const [videosRes, agentsRes, tenantRes, scenariosRes, quizzesRes, videoQuizzesRes] = await Promise.all([
        supabase.from('training_videos').select('*').eq('tenant_id', userProfile.tenant_id).order('sort_order', { ascending: true }),
        supabase.from('ai_agents').select('id, name, name_tr, scenario_category').eq('tenant_id', userProfile.tenant_id),
        isAdmin ? supabase.from('tenants').select('training_webhook_url').eq('id', userProfile.tenant_id).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from('training_video_scenarios').select('training_video_id, agent_id').eq('tenant_id', userProfile.tenant_id),
        supabase.from('quizzes').select('id, title').eq('tenant_id', userProfile.tenant_id).eq('is_active', true),
        supabase.from('training_video_quizzes').select('training_video_id, quiz_id').eq('tenant_id', userProfile.tenant_id),
      ]);
      setVideos(videosRes.data || []);
      setAgents(agentsRes.data || []);
      setQuizzes(quizzesRes.data || []);
      if (tenantRes.data?.training_webhook_url) {
        setWebhookUrl(tenantRes.data.training_webhook_url);
      }
      const scenarioMap: Record<string, string[]> = {};
      (scenariosRes.data || []).forEach((row: { training_video_id: string; agent_id: string }) => {
        if (!scenarioMap[row.training_video_id]) scenarioMap[row.training_video_id] = [];
        scenarioMap[row.training_video_id].push(row.agent_id);
      });
      setVideoScenarios(scenarioMap);
      const quizMap: Record<string, string[]> = {};
      (videoQuizzesRes.data || []).forEach((row: { training_video_id: string; quiz_id: string }) => {
        if (!quizMap[row.training_video_id]) quizMap[row.training_video_id] = [];
        quizMap[row.training_video_id].push(row.quiz_id);
      });
      setVideoQuizzes(quizMap);
    } catch {
      setError(tr ? 'Icerik yuklenirken hata olustu' : 'Error loading content');
    } finally {
      setLoading(false);
    }
  };

  const fireWebhook = async (event: 'created' | 'updated' | 'deleted', videoId: string) => {
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return;
      fetch(`${supabaseUrl}/functions/v1/training-webhook`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ event, video_id: videoId }),
      }).catch(() => {});
    } catch { /* fire and forget */ }
  };

  const saveWebhookUrl = async () => {
    setSavingWebhook(true);
    try {
      await supabase.from('tenants').update({ training_webhook_url: webhookUrl.trim() || null }).eq('id', userProfile!.tenant_id);
    } catch {
      setError(tr ? 'Webhook URL kaydedilemedi' : 'Failed to save webhook URL');
    } finally {
      setSavingWebhook(false);
      setShowWebhookConfig(false);
    }
  };

  const resetForm = () => {
    setForm({ title: '', description: '', video_url: '', thumbnail_url: '', category: 'sales', media_type: 'video', duration_seconds: 0, is_active: true, agent_ids: [], quiz_ids: [], tags: '', file_path: '', file_size_bytes: 0 });
    setEditingId(null);
    setShowForm(false);
    setError('');
  };

  const handleEdit = (v: TrainingVideo) => {
    setForm({
      title: v.title,
      description: v.description,
      video_url: v.video_url,
      thumbnail_url: v.thumbnail_url,
      category: v.category,
      media_type: v.media_type || 'video',
      duration_seconds: v.duration_seconds,
      is_active: v.is_active,
      agent_ids: videoScenarios[v.id] || [],
      quiz_ids: videoQuizzes[v.id] || [],
      tags: (v.tags || []).join(', '),
      file_path: v.file_path || '',
      file_size_bytes: v.file_size_bytes || 0,
    });
    setEditingId(v.id);
    setShowForm(true);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const handleSave = async () => {
    if (!form.title.trim() || (!form.video_url.trim() && !form.file_path.trim())) {
      setError(tr ? 'Baslik ve URL veya dosya zorunludur' : 'Title and URL or file are required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const isScormUpload = form.media_type === 'scorm';
      const url = form.video_url.trim() || form.file_path.trim();
      const detectedType = detectMediaType(url);
      const mediaType = isScormUpload ? 'scorm' : (form.media_type === 'video' && !form.file_path ? detectedType : form.media_type);
      const thumbUrl = form.thumbnail_url.trim() || (mediaType === 'video' ? getYouTubeThumbnail(form.video_url) || '' : '');
      const parsedTags = form.tags.split(',').map(t => t.trim()).filter(Boolean);

      const record: Record<string, unknown> = {
        title: form.title.trim(),
        description: form.description.trim(),
        video_url: isScormUpload ? '' : url,
        thumbnail_url: thumbUrl,
        category: form.category,
        media_type: mediaType,
        duration_seconds: form.duration_seconds,
        is_active: form.is_active,
        agent_id: form.agent_ids.length > 0 ? form.agent_ids[0] : null,
        tags: parsedTags,
        file_path: form.file_path,
        file_size_bytes: form.file_size_bytes,
        updated_at: new Date().toISOString(),
      };

      if (isScormUpload) {
        record.scorm_status = 'processing';
      }

      let savedId = editingId;

      if (editingId) {
        await supabase.from('training_videos').update(record).eq('id', editingId);
      } else {
        const { data: insertedData } = await supabase.from('training_videos').insert({
          ...record,
          tenant_id: userProfile!.tenant_id,
          uploaded_by: user!.id,
          sort_order: videos.length,
        }).select('id').maybeSingle();
        savedId = insertedData?.id || null;
      }

      if (isScormUpload && savedId && form.file_path) {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;

        fetch(`${supabaseUrl}/functions/v1/process-scorm-package`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            training_video_id: savedId,
            zip_storage_path: form.file_path,
          }),
        }).catch(() => {});
      }

      if (savedId) {
        // Sync junction table for multi-scenario linking
        await supabase.from('training_video_scenarios').delete().eq('training_video_id', savedId);
        if (form.agent_ids.length > 0) {
          const rows = form.agent_ids.map(agentId => ({
            training_video_id: savedId,
            agent_id: agentId,
            tenant_id: userProfile!.tenant_id,
          }));
          await supabase.from('training_video_scenarios').insert(rows);
        }
        // Sync junction table for multi-quiz linking
        await supabase.from('training_video_quizzes').delete().eq('training_video_id', savedId);
        if (form.quiz_ids.length > 0) {
          const quizRows = form.quiz_ids.map(quizId => ({
            training_video_id: savedId,
            quiz_id: quizId,
            tenant_id: userProfile!.tenant_id,
          }));
          await supabase.from('training_video_quizzes').insert(quizRows);
        }
        fireWebhook(editingId ? 'updated' : 'created', savedId);
      }

      resetForm();
      await fetchData();
    } catch {
      setError(tr ? 'Kaydetme hatasi' : 'Error saving');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(tr ? 'Bu icerigi silmek istediginize emin misiniz?' : 'Are you sure you want to delete this content?')) return;
    try {
      const video = videos.find(v => v.id === id);
      if (video?.file_path && video.media_type === 'scorm') {
        await supabase.storage.from('scorm-packages').remove([video.file_path]);
      } else if (video?.file_path) {
        await supabase.storage.from('training-media').remove([video.file_path]);
      }
      await supabase.from('training_videos').delete().eq('id', id);
      fireWebhook('deleted', id);
      if (playingId === id) setPlayingId(null);
      await fetchData();
    } catch {
      setError(tr ? 'Silme hatasi' : 'Error deleting');
    }
  };

  const toggleActive = async (id: string, current: boolean) => {
    await supabase.from('training_videos').update({ is_active: !current, updated_at: new Date().toISOString() }).eq('id', id);
    await fetchData();
  };

  const getAgentName = (agentId: string) => {
    const a = agents.find(ag => ag.id === agentId);
    return tr ? (a?.name_tr || a?.name || '-') : (a?.name || '-');
  };

  const getCategoryLabel = (key: string) => {
    const cat = CATEGORIES.find(c => c.key === key);
    return cat ? (tr ? cat.tr : cat.en) : key;
  };

  const getCategoryColor = (key: string): string => {
    const colors: Record<string, string> = {
      sales: 'bg-sky-100 text-sky-700',
      'customer-service': 'bg-emerald-100 text-emerald-700',
      communication: 'bg-amber-100 text-amber-700',
      negotiation: 'bg-rose-100 text-rose-700',
      leadership: 'bg-cyan-100 text-cyan-700',
      'conflict-resolution': 'bg-red-100 text-red-700',
      onboarding: 'bg-teal-100 text-teal-700',
      'product-training': 'bg-blue-100 text-blue-700',
      other: 'bg-slate-100 text-slate-600',
    };
    return colors[key] || 'bg-slate-100 text-slate-600';
  };

  const formatDuration = (sec: number) => {
    if (!sec) return '-';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const filteredVideos = videos.filter(v => {
    if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
    if (mediaFilter !== 'all' && (v.media_type || 'video') !== mediaFilter) return false;
    if (!isAdmin && !v.is_active) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return v.title.toLowerCase().includes(term) || v.description.toLowerCase().includes(term) || (v.tags || []).some(t => t.toLowerCase().includes(term));
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {tr ? 'Akademi' : 'Academy'}
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            {tr
              ? 'Video, ses ve dokuman formatinda egitim icerikleri yukleyin ve yonetin'
              : 'Upload and manage training content in video, audio, and document formats'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowWebhookConfig(!showWebhookConfig)}
              className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
              title={tr ? 'Webhook Ayarlari' : 'Webhook Settings'}
            >
              <Webhook className="w-4 h-4" />
              <span className="hidden sm:inline">{tr ? 'Webhook' : 'Webhook'}</span>
            </button>
            <button
              onClick={() => { resetForm(); setShowForm(true); }}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-xl font-semibold text-sm transition-all shadow-md hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              {tr ? 'Icerik Ekle' : 'Add Content'}
            </button>
          </div>
        )}
      </div>

      {showWebhookConfig && isAdmin && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-slate-200 rounded-xl flex items-center justify-center">
                <Webhook className="w-5 h-5 text-slate-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{tr ? 'Webhook Entegrasyonu' : 'Webhook Integration'}</h3>
                <p className="text-[10px] text-slate-500 mt-0.5">{tr ? 'Egitim icerikleri degistiginde dis platformlara bildirim gonderin' : 'Notify external platforms when training content changes'}</p>
              </div>
            </div>
            <button onClick={() => setShowWebhookConfig(false)} className="p-1.5 hover:bg-white rounded-lg transition-colors">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
          <div className="p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {tr ? 'Push Webhook URL (Otomatik Bildirim)' : 'Push Webhook URL (Auto Notification)'}
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={e => setWebhookUrl(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  placeholder="https://your-platform.com/webhook/training"
                />
                <button
                  onClick={saveWebhookUrl}
                  disabled={savingWebhook}
                  className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {savingWebhook ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {tr ? 'Kaydet' : 'Save'}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5">
                {tr ? 'Icerik eklendiginde, guncellendiginde veya silindiginde bu URL\'e otomatik POST istegi gonderilir' : 'A POST request is sent to this URL automatically when content is added, updated, or deleted'}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                {tr ? 'Pull API Endpoint (Dis Platform Veri Ceker)' : 'Pull API Endpoint (External Platform Fetches Data)'}
              </label>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">{tr ? 'Tum Egitimler' : 'All Trainings'}</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-white px-3 py-2 rounded-lg border border-slate-200 font-mono text-slate-700 truncate">
                      GET {import.meta.env.VITE_SUPABASE_URL}/functions/v1/training-webhook
                    </code>
                    <button
                      onClick={() => navigator.clipboard.writeText(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/training-webhook`)}
                      className="p-2 hover:bg-white rounded-lg transition-colors flex-shrink-0"
                      title={tr ? 'Kopyala' : 'Copy'}
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">{tr ? 'Tek Egitim' : 'Single Training'}</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-white px-3 py-2 rounded-lg border border-slate-200 font-mono text-slate-700 truncate">
                      GET ...training-webhook?video_id=UUID
                    </code>
                    <button
                      onClick={() => navigator.clipboard.writeText(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/training-webhook?video_id=`)}
                      className="p-2 hover:bg-white rounded-lg transition-colors flex-shrink-0"
                      title={tr ? 'Kopyala' : 'Copy'}
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  </div>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  <p className="text-[10px] text-amber-700">
                    <span className="font-bold">{tr ? 'Yetkilendirme:' : 'Auth:'}</span>{' '}
                    {tr ? 'Header\'a X-API-Key veya Authorization: Bearer token ekleyin' : 'Include X-API-Key or Authorization: Bearer token in headers'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">{tr ? 'Filtre Parametreleri' : 'Filter Parameters'}</p>
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <span className="bg-white px-2 py-1 rounded border border-slate-200"><code className="font-mono text-teal-700">category</code> - {tr ? 'Kategori filtresi' : 'Filter by category'}</span>
                    <span className="bg-white px-2 py-1 rounded border border-slate-200"><code className="font-mono text-teal-700">agent_id</code> - {tr ? 'Senaryo filtresi' : 'Filter by agent'}</span>
                    <span className="bg-white px-2 py-1 rounded border border-slate-200"><code className="font-mono text-teal-700">active</code> - {tr ? 'true/false' : 'true/false'}</span>
                    <span className="bg-white px-2 py-1 rounded border border-slate-200"><code className="font-mono text-teal-700">limit, offset</code> - {tr ? 'Sayfalama' : 'Pagination'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">{tr ? 'Push Webhook Ornek Payload' : 'Push Webhook Example Payload'}</p>
              <pre className="text-[10px] bg-slate-900 text-emerald-400 p-3 rounded-xl overflow-x-auto font-mono leading-relaxed">{`{
  "event": "created | updated | deleted",
  "timestamp": "2026-04-29T12:00:00Z",
  "tenant": { "id": "...", "name": "..." },
  "training_video": {
    "id": "...",
    "title": "Satis Teknikleri 101",
    "description": "...",
    "video_url": "https://...",
    "category": "sales",
    "media_type": "video",
    "tags": ["empati", "ikna"],
    "duration_seconds": 360
  }
}`}</pre>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={() => setError('')} className="ml-auto">
            <X className="w-4 h-4 text-red-400 hover:text-red-600" />
          </button>
        </div>
      )}

      {showForm && isAdmin && (
        <TrainingForm
          formRef={formRef}
          form={form}
          setForm={setForm}
          editingId={editingId}
          saving={saving}
          tr={tr}
          agents={agents}
          quizzes={quizzes}
          tenantId={userProfile?.tenant_id || ''}
          onSave={handleSave}
          onCancel={resetForm}
          onError={setError}
        />
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder={tr ? 'Icerik veya etiket ara...' : 'Search content or tags...'}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
              />
            </div>
            <select
              value={mediaFilter}
              onChange={e => setMediaFilter(e.target.value)}
              className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            >
              <option value="all">{tr ? 'Tum Tipler' : 'All Types'}</option>
              {MEDIA_TYPES.map(t => (
                <option key={t.key} value={t.key}>{tr ? t.tr : t.en}</option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            >
              <option value="all">{tr ? 'Tum Kategoriler' : 'All Categories'}</option>
              {CATEGORIES.map(c => (
                <option key={c.key} value={c.key}>{tr ? c.tr : c.en}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredVideos.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Video className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-2">
              {tr ? 'Henuz icerik eklenmemis' : 'No content yet'}
            </h3>
            <p className="text-sm text-slate-400">
              {tr
                ? 'Egitim icerikleri ekleyerek simulasyon deneyimini zenginlestirin'
                : 'Add training content to enrich the simulation experience'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            {filteredVideos.map(video => (
              <MediaCard
                key={video.id}
                video={video}
                isPlaying={playingId === video.id}
                isAdmin={isAdmin}
                tr={tr}
                onPlay={() => {
                  if (video.media_type === 'scorm' && video.scorm_status === 'ready') {
                    setScormPlayingVideo(video);
                  } else {
                    setPlayingId(playingId === video.id ? null : video.id);
                  }
                }}
                onEdit={() => handleEdit(video)}
                onDelete={() => handleDelete(video.id)}
                onToggleActive={() => toggleActive(video.id, video.is_active)}
                getCategoryLabel={getCategoryLabel}
                getCategoryColor={getCategoryColor}
                getAgentName={getAgentName}
                formatDuration={formatDuration}
                linkedScenarios={videoScenarios[video.id] || (video.agent_id ? [video.agent_id] : [])}
                linkedQuizCount={videoQuizzes[video.id]?.length || 0}
              />
            ))}
          </div>
        )}
      </div>

      {scormPlayingVideo && (
        <ScormPlayer
          url={scormPlayingVideo.video_url}
          title={scormPlayingVideo.title}
          onClose={() => setScormPlayingVideo(null)}
        />
      )}
    </div>
  );
}

function TrainingForm({
  formRef, form, setForm, editingId, saving, tr, agents, quizzes, tenantId, onSave, onCancel, onError,
}: {
  formRef: React.RefObject<HTMLDivElement>;
  form: { title: string; description: string; video_url: string; thumbnail_url: string; category: string; media_type: string; duration_seconds: number; is_active: boolean; agent_ids: string[]; quiz_ids: string[]; tags: string; file_path: string; file_size_bytes: number };
  setForm: React.Dispatch<React.SetStateAction<typeof form>>;
  editingId: string | null;
  saving: boolean;
  tr: boolean;
  agents: Agent[];
  quizzes: { id: string; title: string }[];
  tenantId: string;
  onSave: () => void;
  onCancel: () => void;
  onError: (msg: string) => void;
}) {
  const [uploadMode, setUploadMode] = useState<'url' | 'file' | 'scorm'>(form.media_type === 'scorm' ? 'scorm' : form.file_path ? 'file' : 'url');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [thumbnailUploading, setThumbnailUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  const acceptExtensions = Object.values(ALLOWED_EXTENSIONS).flat().join(',');

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    let detectedType = 'video';
    if (ALLOWED_EXTENSIONS.audio.includes(ext)) detectedType = 'audio';
    else if (ALLOWED_EXTENSIONS.document.includes(ext)) detectedType = 'document';

    setUploading(true);
    setUploadProgress(10);

    try {
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${tenantId}/${timestamp}_${safeName}`;

      setUploadProgress(20);

      const CHUNK_SIZE = 6 * 1024 * 1024;
      if (file.size > CHUNK_SIZE) {
        const { data: uploadData, error: createError } = await supabase.storage
          .from('training-media')
          .createSignedUploadUrl(filePath);

        if (createError || !uploadData) {
          const { error: uploadError } = await supabase.storage
            .from('training-media')
            .upload(filePath, file, { cacheControl: '3600', upsert: true });
          if (uploadError) throw uploadError;
        } else {
          const { error: uploadError } = await supabase.storage
            .from('training-media')
            .uploadToSignedUrl(filePath, uploadData.token, file, { cacheControl: '3600', upsert: true });
          if (uploadError) throw uploadError;
        }
      } else {
        const { error: uploadError } = await supabase.storage
          .from('training-media')
          .upload(filePath, file, { cacheControl: '3600', upsert: true });
        if (uploadError) throw uploadError;
      }

      setUploadProgress(80);

      const { data: urlData } = supabase.storage.from('training-media').getPublicUrl(filePath);
      const publicUrl = urlData?.publicUrl || '';

      setForm(p => ({
        ...p,
        video_url: publicUrl,
        file_path: filePath,
        file_size_bytes: file.size,
        media_type: detectedType,
        title: p.title || file.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' '),
      }));

      setUploadProgress(100);
      setTimeout(() => setUploadProgress(0), 1500);
    } catch (err: any) {
      onError(tr ? `Dosya yuklenemedi: ${err.message || 'Bilinmeyen hata'}` : `Upload failed: ${err.message || 'Unknown error'}`);
    } finally {
      setUploading(false);
    }
  };

  const removeUploadedFile = async () => {
    if (form.file_path) {
      await supabase.storage.from('training-media').remove([form.file_path]);
    }
    setForm(p => ({ ...p, video_url: '', file_path: '', file_size_bytes: 0 }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleThumbnailSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError(tr ? 'Lutfen bir gorsel dosyasi secin' : 'Please select an image file');
      return;
    }
    setThumbnailUploading(true);
    try {
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${tenantId}/thumbnails/${timestamp}_${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from('training-media')
        .upload(filePath, file, { cacheControl: '3600', upsert: false });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('training-media').getPublicUrl(filePath);
      setForm(p => ({ ...p, thumbnail_url: urlData?.publicUrl || '' }));
    } catch (err: any) {
      onError(tr ? `Gorsel yuklenemedi: ${err.message || 'Bilinmeyen hata'}` : `Image upload failed: ${err.message || 'Unknown error'}`);
    } finally {
      setThumbnailUploading(false);
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
    }
  };

  return (
    <div ref={formRef} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-50 to-emerald-50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-teal-100 rounded-xl flex items-center justify-center">
            <Upload className="w-5 h-5 text-teal-600" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            {editingId ? (tr ? 'Icerigi Duzenle' : 'Edit Content') : (tr ? 'Yeni Icerik Ekle' : 'Add New Content')}
          </h3>
        </div>
        <button onClick={onCancel} className="p-1.5 hover:bg-white rounded-lg transition-colors">
          <X className="w-4 h-4 text-slate-500" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Baslik *' : 'Title *'}</label>
            <input
              type="text"
              value={form.title}
              onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
              placeholder={tr ? 'Icerik basligi' : 'Content title'}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Medya Tipi' : 'Media Type'}</label>
            <select
              value={form.media_type}
              onChange={e => setForm(p => ({ ...p, media_type: e.target.value }))}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            >
              {MEDIA_TYPES.map(t => (
                <option key={t.key} value={t.key}>{tr ? t.tr : t.en}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Kategori' : 'Category'}</label>
            <select
              value={form.category}
              onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            >
              {CATEGORIES.map(c => (
                <option key={c.key} value={c.key}>{tr ? c.tr : c.en}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">{tr ? 'Icerik Kaynagi *' : 'Content Source *'}</label>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <button
              type="button"
              onClick={() => { setUploadMode('url'); setForm(p => ({ ...p, media_type: p.media_type === 'scorm' ? 'video' : p.media_type })); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                uploadMode === 'url' ? 'bg-teal-50 border-teal-300 text-teal-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
            >
              <Link2 className="w-4 h-4" />
              {tr ? 'URL / Link' : 'URL / Link'}
            </button>
            <button
              type="button"
              onClick={() => { setUploadMode('file'); setForm(p => ({ ...p, media_type: p.media_type === 'scorm' ? 'video' : p.media_type })); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                uploadMode === 'file' ? 'bg-teal-50 border-teal-300 text-teal-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
            >
              <HardDrive className="w-4 h-4" />
              {tr ? 'Dosya Yukle' : 'Upload File'}
            </button>
            <button
              type="button"
              onClick={() => { setUploadMode('scorm'); setForm(p => ({ ...p, media_type: 'scorm' })); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                uploadMode === 'scorm' ? 'bg-sky-50 border-sky-300 text-sky-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
            >
              <Package className="w-4 h-4" />
              SCORM
            </button>
          </div>

          {uploadMode === 'url' ? (
            <div>
              <input
                type="text"
                value={form.file_path ? '' : form.video_url}
                onChange={e => setForm(p => ({ ...p, video_url: e.target.value, file_path: '', file_size_bytes: 0 }))}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                placeholder={tr ? 'https://youtube.com/watch?v=... veya dosya URL\'si' : 'https://youtube.com/watch?v=... or file URL'}
                disabled={!!form.file_path}
              />
              <p className="text-[10px] text-slate-400 mt-1">
                {tr ? 'YouTube, Vimeo, MP4, MP3, WAV, PDF ve diger formatlar desteklenir' : 'YouTube, Vimeo, MP4, MP3, WAV, PDF and other formats supported'}
              </p>
            </div>
          ) : uploadMode === 'scorm' ? (
            <ScormUploadSection
              form={form}
              setForm={setForm}
              uploading={uploading}
              setUploading={setUploading}
              uploadProgress={uploadProgress}
              setUploadProgress={setUploadProgress}
              tenantId={tenantId}
              tr={tr}
              onError={onError}
            />
          ) : (
            <div>
              {form.file_path ? (
                <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-emerald-800 truncate">{form.file_path.split('/').pop()}</p>
                    {form.file_size_bytes > 0 && (
                      <p className="text-[11px] text-emerald-600">{formatFileSize(form.file_size_bytes)}</p>
                    )}
                  </div>
                  <button onClick={removeUploadedFile} className="p-1.5 hover:bg-emerald-100 rounded-lg transition-colors">
                    <X className="w-4 h-4 text-emerald-600" />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => !uploading && fileInputRef.current?.click()}
                  className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
                    uploading ? 'border-teal-300 bg-teal-50' : 'border-slate-200 hover:border-teal-400 hover:bg-teal-50/30'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={acceptExtensions}
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  {uploading ? (
                    <div className="space-y-3">
                      <Loader2 className="w-8 h-8 text-teal-500 animate-spin mx-auto" />
                      <p className="text-sm font-medium text-teal-700">{tr ? 'Yukleniyor...' : 'Uploading...'}</p>
                      <div className="w-48 mx-auto bg-teal-100 rounded-full h-2">
                        <div className="h-2 bg-teal-500 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                        <FileUp className="w-7 h-7 text-slate-400" />
                      </div>
                      <p className="text-sm font-medium text-slate-700 mb-1">
                        {tr ? 'Dosya secmek icin tiklayin veya suruleyip birakin' : 'Click to select file or drag and drop'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {tr ? 'MP4, WebM, MOV, MP3, WAV, PDF, DOCX, PPTX - Maks 500MB' : 'MP4, WebM, MOV, MP3, WAV, PDF, DOCX, PPTX - Max 500MB'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <div className="flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-slate-400" />
                {tr ? 'Bagli Senaryolar (Opsiyonel)' : 'Linked Scenarios (Optional)'}
                {form.agent_ids.length > 0 && (
                  <span className="ml-1 text-[9px] bg-teal-100 text-teal-700 px-1.5 py-0.5 rounded-full font-bold">{form.agent_ids.length}</span>
                )}
              </div>
            </label>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[160px] overflow-y-auto">
              {agents.length === 0 ? (
                <p className="px-3.5 py-2.5 text-xs text-slate-400">{tr ? 'Henuz senaryo olusturulmamis' : 'No scenarios created yet'}</p>
              ) : (
                agents.map(a => {
                  const isSelected = form.agent_ids.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className={`flex items-center gap-2.5 px-3.5 py-2 cursor-pointer transition-colors border-b border-slate-100 last:border-b-0 ${isSelected ? 'bg-teal-50' : 'hover:bg-slate-50'}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setForm(p => ({
                            ...p,
                            agent_ids: isSelected
                              ? p.agent_ids.filter(id => id !== a.id)
                              : [...p.agent_ids, a.id]
                          }));
                        }}
                        className="w-3.5 h-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className={`text-xs ${isSelected ? 'font-semibold text-teal-700' : 'text-slate-600'}`}>
                        {tr ? (a.name_tr || a.name) : a.name}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {tr ? 'Kullanici bagli senaryoyu tamamladiginda bu egitim otomatik atanir' : 'Training auto-assigned when user completes a linked scenario'}
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <div className="flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-slate-400" />
                {tr ? 'Etiketler (Opsiyonel)' : 'Tags (Optional)'}
              </div>
            </label>
            <input
              type="text"
              value={form.tags}
              onChange={e => setForm(p => ({ ...p, tags: e.target.value }))}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
              placeholder={tr ? 'empati, aktif dinleme, cozum odakli' : 'empathy, active listening, solution-focused'}
            />
            <p className="text-[10px] text-slate-400 mt-1">
              {tr ? 'Virgul ile ayirin. Zayif alanlara gore otomatik oneri icin kullanilir' : 'Separate with commas. Used for automatic recommendations based on weak areas'}
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
              {tr ? 'Bagli Quizler (Opsiyonel)' : 'Linked Quizzes (Optional)'}
              {form.quiz_ids.length > 0 && (
                <span className="ml-1 text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold">{form.quiz_ids.length}</span>
              )}
            </div>
          </label>
          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[140px] overflow-y-auto">
            {quizzes.length === 0 ? (
              <p className="px-3.5 py-2.5 text-xs text-slate-400">{tr ? 'Henuz quiz olusturulmamis' : 'No quizzes created yet'}</p>
            ) : (
              quizzes.map(q => {
                const isSelected = form.quiz_ids.includes(q.id);
                return (
                  <label
                    key={q.id}
                    className={`flex items-center gap-2.5 px-3.5 py-2 cursor-pointer transition-colors border-b border-slate-100 last:border-b-0 ${isSelected ? 'bg-amber-50' : 'hover:bg-slate-50'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {
                        setForm(p => ({
                          ...p,
                          quiz_ids: isSelected
                            ? p.quiz_ids.filter(id => id !== q.id)
                            : [...p.quiz_ids, q.id]
                        }));
                      }}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                    />
                    <span className={`text-xs ${isSelected ? 'font-semibold text-amber-700' : 'text-slate-600'}`}>
                      {q.title}
                    </span>
                  </label>
                );
              })
            )}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {tr ? 'Egitim tamamlandiginda secili quizler kullaniciya otomatik atanir' : 'Selected quizzes are auto-assigned to user when training is completed'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              <div className="flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                {tr ? 'Kapak Fotografi' : 'Cover Photo'}
              </div>
            </label>
            {form.thumbnail_url ? (
              <div className="relative group">
                <img
                  src={form.thumbnail_url}
                  alt="Cover"
                  className="w-full h-24 object-cover rounded-xl border border-slate-200"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
                <button
                  type="button"
                  onClick={() => setForm(p => ({ ...p, thumbnail_url: '' }))}
                  className="absolute top-1.5 right-1.5 p-1 bg-red-500 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div
                  onClick={() => !thumbnailUploading && thumbnailInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-4 text-center transition-all cursor-pointer ${
                    thumbnailUploading ? 'border-teal-300 bg-teal-50' : 'border-slate-200 hover:border-teal-400 hover:bg-teal-50/30'
                  }`}
                >
                  <input
                    ref={thumbnailInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleThumbnailSelect}
                    className="hidden"
                  />
                  {thumbnailUploading ? (
                    <Loader2 className="w-5 h-5 text-teal-500 animate-spin mx-auto" />
                  ) : (
                    <>
                      <ImageIcon className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                      <p className="text-[10px] text-slate-500 font-medium">{tr ? 'Gorsel yukle' : 'Upload image'}</p>
                    </>
                  )}
                </div>
                <input
                  type="text"
                  value={form.thumbnail_url}
                  onChange={e => setForm(p => ({ ...p, thumbnail_url: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  placeholder={tr ? 'veya URL yapistir' : 'or paste URL'}
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Egitim Suresi (dk:sn)' : 'Duration (min:sec)'}</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={Math.floor((form.duration_seconds || 0) / 60) || ''}
                onChange={e => {
                  const mins = parseInt(e.target.value) || 0;
                  const secs = (form.duration_seconds || 0) % 60;
                  setForm(p => ({ ...p, duration_seconds: mins * 60 + secs }));
                }}
                className="w-20 px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                min={0}
                placeholder={tr ? 'dk' : 'min'}
              />
              <span className="text-slate-400 font-bold">:</span>
              <input
                type="number"
                value={(form.duration_seconds || 0) % 60 || ''}
                onChange={e => {
                  const secs = Math.min(parseInt(e.target.value) || 0, 59);
                  const mins = Math.floor((form.duration_seconds || 0) / 60);
                  setForm(p => ({ ...p, duration_seconds: mins * 60 + secs }));
                }}
                className="w-20 px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                min={0}
                max={59}
                placeholder={tr ? 'sn' : 'sec'}
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">{tr ? 'Toplam: ' : 'Total: '}{form.duration_seconds || 0}s</p>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 cursor-pointer pb-2.5">
              <div
                className={`relative w-10 h-5 rounded-full transition-colors ${form.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`}
                onClick={() => setForm(p => ({ ...p, is_active: !p.is_active }))}
              >
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${form.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <span className="text-xs font-medium text-slate-600">
                {form.is_active ? (tr ? 'Aktif' : 'Active') : (tr ? 'Pasif' : 'Inactive')}
              </span>
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">{tr ? 'Aciklama' : 'Description'}</label>
          <textarea
            value={form.description}
            onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none resize-none"
            rows={3}
            placeholder={tr ? 'Icerik hakkinda kisa aciklama...' : 'Brief description about the content...'}
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={onSave}
            disabled={saving || uploading}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-xl font-semibold text-sm transition-all shadow-md disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {editingId ? (tr ? 'Guncelle' : 'Update') : (tr ? 'Kaydet' : 'Save')}
          </button>
          <button
            onClick={onCancel}
            className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
          >
            {tr ? 'Iptal' : 'Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
}

function MediaCard({
  video, isPlaying, isAdmin, tr, onPlay, onEdit, onDelete, onToggleActive,
  getCategoryLabel, getCategoryColor, getAgentName, formatDuration, linkedScenarios, linkedQuizCount,
}: {
  video: TrainingVideo;
  isPlaying: boolean;
  isAdmin: boolean;
  tr: boolean;
  onPlay: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
  getCategoryLabel: (key: string) => string;
  getCategoryColor: (key: string) => string;
  getAgentName: (id: string) => string;
  formatDuration: (sec: number) => string;
  linkedScenarios: string[];
  linkedQuizCount: number;
}) {
  const mediaType = video.media_type || 'video';
  const embedUrl = getEmbedUrl(video.video_url);
  const directVideo = isDirectVideo(video.video_url);
  const isAudio = mediaType === 'audio';
  const isDocument = mediaType === 'document';
  const isScorm = mediaType === 'scorm';
  const [linkCopied, setLinkCopied] = useState(false);

  const copyShareLink = () => {
    const shareUrl = `${window.location.origin}/training/share/${video.share_token}`;
    navigator.clipboard.writeText(shareUrl);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const MediaIcon = isScorm ? Package : isAudio ? Music : isDocument ? FileText : Video;

  return (
    <div className={`group rounded-xl border overflow-hidden transition-all hover:shadow-lg ${!video.is_active ? 'border-slate-200 opacity-60' : 'border-slate-200'}`}>
      <div className="relative aspect-video bg-slate-900">
        {isPlaying && embedUrl ? (
          <iframe
            src={embedUrl}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : isPlaying && directVideo ? (
          <video
            src={video.video_url}
            className="w-full h-full"
            controls
            autoPlay
          />
        ) : isPlaying && isAudio ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 p-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-teal-500 to-emerald-400 flex items-center justify-center mb-4 animate-pulse">
              <Volume2 className="w-10 h-10 text-white" />
            </div>
            <audio src={video.video_url} controls autoPlay className="w-full max-w-[250px]" />
            <button onClick={onPlay} className="mt-3 text-xs text-slate-400 hover:text-white transition-colors flex items-center gap-1">
              <Pause className="w-3 h-3" />
              {tr ? 'Kapat' : 'Close'}
            </button>
          </div>
        ) : (
          <div className="cursor-pointer w-full h-full" onClick={(!isDocument) ? onPlay : undefined}>
            {video.thumbnail_url ? (
              <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
            ) : isScorm ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-sky-900 to-slate-900">
                <Package className="w-12 h-12 text-sky-400 mb-2" />
                {video.scorm_status === 'processing' && (
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />
                    <span className="text-xs text-sky-300 font-medium">
                      {tr ? 'Isleniyor...' : 'Processing...'}
                    </span>
                  </div>
                )}
                {video.scorm_status === 'error' && (
                  <span className="text-xs text-red-400 font-medium">
                    {tr ? 'Hata olustu' : 'Error occurred'}
                  </span>
                )}
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                <MediaIcon className="w-12 h-12 text-slate-600" />
              </div>
            )}
            {isScorm && video.scorm_status === 'ready' && (
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                  <BookOpen className="w-6 h-6 text-sky-600" />
                </div>
              </div>
            )}
            {!isDocument && !isScorm && (
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                  <Play className="w-6 h-6 text-slate-900 ml-0.5" />
                </div>
              </div>
            )}
            {isDocument && (
              <a
                href={video.video_url}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center"
              >
                <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                  <ExternalLink className="w-6 h-6 text-slate-900" />
                </div>
              </a>
            )}
            {video.duration_seconds > 0 && (
              <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/70 rounded text-[10px] text-white font-medium">
                {formatDuration(video.duration_seconds)}
              </div>
            )}
            <div className="absolute top-2 left-2 flex items-center gap-1.5">
              {!video.is_active && (
                <span className="px-2 py-0.5 bg-red-600 rounded text-[10px] text-white font-bold">
                  {tr ? 'Pasif' : 'Inactive'}
                </span>
              )}
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                isScorm ? 'bg-sky-500 text-white' : isAudio ? 'bg-amber-500 text-white' : isDocument ? 'bg-blue-500 text-white' : 'bg-teal-500 text-white'
              }`}>
                {isScorm ? 'SCORM' : isAudio ? (tr ? 'Ses' : 'Audio') : isDocument ? (tr ? 'Dokuman' : 'Doc') : 'Video'}
              </span>
              {video.file_path && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500 text-white flex items-center gap-0.5">
                  <HardDrive className="w-2.5 h-2.5" />
                  {tr ? 'Yuklendi' : 'Uploaded'}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-tight">{video.title}</h4>
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold flex-shrink-0 ${getCategoryColor(video.category)}`}>
            {getCategoryLabel(video.category)}
          </span>
        </div>

        {video.description && (
          <p className="text-xs text-slate-500 line-clamp-2 mb-2 leading-relaxed">{video.description}</p>
        )}

        {linkedScenarios.length > 0 && (
          <div className="flex items-center gap-1 mb-2 flex-wrap">
            <Bot className="w-3 h-3 text-teal-500 flex-shrink-0" />
            {linkedScenarios.map((agentId: string) => (
              <span key={agentId} className="text-[10px] font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                {getAgentName(agentId)}
              </span>
            ))}
          </div>
        )}

        {linkedQuizCount > 0 && (
          <div className="flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="w-3 h-3 text-amber-500" />
            <span className="text-[10px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              {linkedQuizCount} Quiz
            </span>
          </div>
        )}

        {video.tags && video.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {video.tags.slice(0, 4).map((tag, i) => (
              <span key={i} className="text-[9px] px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200 font-medium">
                {tag}
              </span>
            ))}
            {video.tags.length > 4 && (
              <span className="text-[9px] text-slate-400 font-medium">+{video.tags.length - 4}</span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 text-[10px] text-slate-400">
            {video.duration_seconds > 0 && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDuration(video.duration_seconds)}
              </span>
            )}
            {video.file_size_bytes > 0 && (
              <span className="flex items-center gap-1">
                <HardDrive className="w-3 h-3" />
                {formatFileSize(video.file_size_bytes)}
              </span>
            )}
            <span>{new Date(video.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={copyShareLink}
              className={`p-1.5 rounded-lg transition-colors ${linkCopied ? 'bg-emerald-50 text-emerald-600' : 'hover:bg-sky-50 text-sky-500'}`}
              title={linkCopied ? (tr ? 'Kopyalandi!' : 'Copied!') : (tr ? 'Paylas Linkini Kopyala' : 'Copy Share Link')}
            >
              {linkCopied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={onToggleActive}
                  className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
                  title={video.is_active ? (tr ? 'Pasif Yap' : 'Deactivate') : (tr ? 'Aktif Yap' : 'Activate')}
                >
                  {video.is_active ? <Eye className="w-3.5 h-3.5 text-emerald-500" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                </button>
                <button onClick={onEdit} className="p-1.5 hover:bg-teal-50 rounded-lg transition-colors">
                  <Pencil className="w-3.5 h-3.5 text-teal-500" />
                </button>
                <button onClick={onDelete} className="p-1.5 hover:bg-red-50 rounded-lg transition-colors">
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScormUploadSection({
  form, setForm, uploading, setUploading, uploadProgress, setUploadProgress, tenantId, tr, onError,
}: {
  form: { title: string; description: string; video_url: string; thumbnail_url: string; category: string; media_type: string; duration_seconds: number; is_active: boolean; agent_ids: string[]; quiz_ids: string[]; tags: string; file_path: string; file_size_bytes: number };
  setForm: React.Dispatch<React.SetStateAction<typeof form>>;
  uploading: boolean;
  setUploading: (v: boolean) => void;
  uploadProgress: number;
  setUploadProgress: (v: number) => void;
  tenantId: string;
  tr: boolean;
  onError: (msg: string) => void;
}) {
  const scormInputRef = useRef<HTMLInputElement>(null);

  const handleScormSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.zip')) {
      onError(tr ? 'Lutfen .zip formatinda bir SCORM paketi secin' : 'Please select a .zip SCORM package');
      return;
    }

    setUploading(true);
    setUploadProgress(10);

    try {
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${tenantId}/${timestamp}_${safeName}`;

      setUploadProgress(30);

      const { error: uploadError } = await supabase.storage
        .from('scorm-packages')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (uploadError) throw uploadError;

      setUploadProgress(100);

      setForm(p => ({
        ...p,
        file_path: filePath,
        file_size_bytes: file.size,
        media_type: 'scorm',
        title: p.title || file.name.replace(/\.zip$/i, '').replace(/[_-]/g, ' '),
      }));

      setTimeout(() => setUploadProgress(0), 1500);
    } catch (err: any) {
      onError(tr ? `SCORM yuklenemedi: ${err.message || 'Bilinmeyen hata'}` : `SCORM upload failed: ${err.message || 'Unknown error'}`);
    } finally {
      setUploading(false);
    }
  };

  const removeScormFile = async () => {
    if (form.file_path) {
      await supabase.storage.from('scorm-packages').remove([form.file_path]);
    }
    setForm(p => ({ ...p, video_url: '', file_path: '', file_size_bytes: 0 }));
    if (scormInputRef.current) scormInputRef.current.value = '';
  };

  return (
    <div>
      {form.file_path ? (
        <div className="flex items-center gap-3 p-4 bg-sky-50 border border-sky-200 rounded-xl">
          <Package className="w-5 h-5 text-sky-600 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sky-800 truncate">{form.file_path.split('/').pop()}</p>
            {form.file_size_bytes > 0 && (
              <p className="text-[11px] text-sky-600">{formatFileSize(form.file_size_bytes)}</p>
            )}
            <p className="text-[10px] text-sky-500 mt-0.5">
              {tr ? 'Kaydedildiginde otomatik olarak acilacak' : 'Will be automatically extracted when saved'}
            </p>
          </div>
          <button onClick={removeScormFile} className="p-1.5 hover:bg-sky-100 rounded-lg transition-colors">
            <X className="w-4 h-4 text-sky-600" />
          </button>
        </div>
      ) : (
        <div
          onClick={() => !uploading && scormInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
            uploading ? 'border-sky-300 bg-sky-50' : 'border-slate-200 hover:border-sky-400 hover:bg-sky-50/30'
          }`}
        >
          <input
            ref={scormInputRef}
            type="file"
            accept=".zip"
            onChange={handleScormSelect}
            className="hidden"
          />
          {uploading ? (
            <div className="space-y-3">
              <Loader2 className="w-8 h-8 text-sky-500 animate-spin mx-auto" />
              <p className="text-sm font-medium text-sky-700">{tr ? 'SCORM paketi yukleniyor...' : 'Uploading SCORM package...'}</p>
              <div className="w-48 mx-auto bg-sky-100 rounded-full h-2">
                <div className="h-2 bg-sky-500 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          ) : (
            <>
              <div className="w-14 h-14 bg-sky-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Package className="w-7 h-7 text-sky-500" />
              </div>
              <p className="text-sm font-medium text-slate-700 mb-1">
                {tr ? 'SCORM ZIP paketini secmek icin tiklayin' : 'Click to select SCORM ZIP package'}
              </p>
              <p className="text-[11px] text-slate-400">
                {tr ? 'imsmanifest.xml ve shared/index.html iceren SCORM ZIP dosyasi - Maks 500MB' : 'SCORM ZIP file containing imsmanifest.xml and shared/index.html - Max 500MB'}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
