import { useState, useEffect, useRef } from 'react';
import { Monitor, Mic, MicOff, Volume2, VolumeX, Play, Pause, Square, Trash2, Upload, Download, Eye, CreditCard as Edit3, Search, Filter, Loader2, AlertCircle, CheckCircle, Clock, X, Maximize2, SkipBack, SkipForward, CircleDot, FileVideo, Info, Sparkles, Award, ShieldCheck, ScrollText } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useScreenRecorder } from '../hooks/useScreenRecorder';
import { useScreenRecordings } from '../hooks/useScreenRecordings';
import { useRecordingUpload } from '../hooks/useRecordingUpload';
import { ScreenRecording, RecordingStatus, PAGE_SIZE } from '../types/screenRecording';

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getStatusBadge(status: RecordingStatus) {
  const map: Record<RecordingStatus, { label: string; color: string }> = {
    recording: { label: 'Kaydediliyor', color: 'bg-red-100 text-red-700' },
    processing: { label: 'Isleniyor', color: 'bg-yellow-100 text-yellow-700' },
    uploading: { label: 'Yukleniyor', color: 'bg-blue-100 text-blue-700' },
    completed: { label: 'Tamamlandi', color: 'bg-emerald-100 text-emerald-700' },
    failed: { label: 'Basarisiz', color: 'bg-red-100 text-red-700' },
    cancelled: { label: 'Iptal Edildi', color: 'bg-slate-100 text-slate-700' },
  };
  const s = map[status] || map.cancelled;
  return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${s.color}`}>{s.label}</span>;
}

export default function ScreenRecordings() {
  const { user, userProfile, hasPermission } = useAuth();
  const recorder = useScreenRecorder();
  const { recordings, loading, totalCount, page, fetchRecordings, deleteRecording, getSignedUrl, updateRecording } = useScreenRecordings();
  const uploader = useRecordingUpload();

  const [showKvkk, setShowKvkk] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [kvkkLogging, setKvkkLogging] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [consentConfig, setConsentConfig] = useState({ title: '', description: '', sessionId: '', screenAudio: true, microphone: true });
  const [activeRecordingId, setActiveRecordingId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [playerModal, setPlayerModal] = useState<{ recording: ScreenRecording; url: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<ScreenRecording | null>(null);
  const [editModal, setEditModal] = useState<ScreenRecording | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [aiScoringId, setAiScoringId] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{
    recording: ScreenRecording;
    total_score: number;
    max_total: number;
    percentage: number;
    summary: string;
    sentiment: string;
    criteria_scores: Array<{ criteria_id: string; name: string; max_score: number; score: number; notes: string }>;
    keywords: string[];
    recommendations: string[];
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    fetchRecordings({ search: searchQuery, status: statusFilter });
  }, [fetchRecordings]);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  useEffect(() => {
    if (recorder.blob && !recorder.isRecording) {
      const url = URL.createObjectURL(recorder.blob);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [recorder.blob, recorder.isRecording]);

  const KVKK_TEXT = `KVKK AYDINLATMA METNİ VE AÇIK RIZA BEYANI

6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") kapsamında, ekran kaydı sürecinde işlenecek kişisel verileriniz hakkında aşağıdaki bilgilendirmeyi dikkatlice okuyunuz.

1. VERİ SORUMLUSU
Ekran kaydı hizmeti kapsamında kişisel verileriniz, bağlı bulunduğunuz kuruluş ("Şirket") tarafından veri sorumlusu sıfatıyla işlenmektedir.

2. İŞLENEN KİŞİSEL VERİLER
Ekran kaydı sırasında aşağıdaki kişisel veriler işlenebilir:
- Ekran görüntüsü ve ekranda görünen tüm içerikler
- Mikrofon aracılığıyla kaydedilen ses verileri
- Sistem sesleri
- Kayıt tarihi, süresi ve teknik meta veriler
- Kullanıcı kimlik bilgileri (ad, e-posta, kullanıcı ID)

3. VERİ İŞLEME AMACI
Kişisel verileriniz aşağıdaki amaçlarla işlenmektedir:
- Eğitim ve gelişim süreçlerinin değerlendirilmesi
- Performans analizi ve iyileştirme
- Kalite güvence ve denetim
- Yasal yükümlülüklerin yerine getirilmesi

4. VERİ AKTARIMI
Kaydedilen veriler, güvenli sunucularda saklanmakta olup yetkili yöneticiler ve ilgili birimlerle paylaşılabilir.

5. VERİ SAKLAMA SÜRESİ
Kişisel verileriniz, işleme amacının gerektirdiği süre boyunca saklanacaktır.

6. HAKLARINIZ
KVKK'nın 11. maddesi uyarınca; kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, düzeltilmesini veya silinmesini isteme haklarına sahipsiniz.

Bu metni okuduğunuzu ve ekran kaydı sürecinde kişisel verilerinizin yukarıda belirtilen şekilde işlenmesine açık rıza gösterdiğinizi onaylayınız.`;

  const handleStartClick = () => {
    if (recorder.isRecording) return;
    setKvkkAccepted(false);
    setShowKvkk(true);
  };

  const handleKvkkAccept = async () => {
    setKvkkLogging(true);
    try {
      await supabase.from('kvkk_consent_logs').insert({
        user_id: user!.id,
        tenant_id: userProfile!.tenant_id,
        consent_type: 'screen_recording',
        consent_text: KVKK_TEXT,
        accepted: true,
        user_agent: navigator.userAgent,
      });
    } catch (err) {
      console.error('KVKK consent log error:', err);
    }
    setKvkkLogging(false);
    setShowKvkk(false);
    setConsentConfig({ title: '', description: '', sessionId: '', screenAudio: true, microphone: true });
    setShowConsent(true);
  };

  const handleConsentConfirm = async () => {
    if (!consentConfig.title.trim()) {
      setToast({ type: 'error', message: 'Kayit basligi zorunludur.' });
      return;
    }
    setShowConsent(false);

    const { data: record, error } = await supabase
      .from('screen_recordings')
      .insert({
        tenant_id: userProfile!.tenant_id,
        user_id: user!.id,
        title: consentConfig.title.trim(),
        description: consentConfig.description.trim() || null,
        session_id: consentConfig.sessionId.trim() || null,
        has_screen_audio: consentConfig.screenAudio,
        has_microphone_audio: consentConfig.microphone,
        status: 'recording',
      })
      .select('id')
      .single();

    if (error) {
      setToast({ type: 'error', message: 'Kayit olusturulamadi.' });
      return;
    }

    setActiveRecordingId(record.id);
    await recorder.startRecording({ screenAudio: consentConfig.screenAudio, microphone: consentConfig.microphone });
  };

  const handleStopRecording = () => {
    recorder.stopRecording();
  };

  const handleUpload = async () => {
    if (!recorder.blob || !activeRecordingId) return;
    const result = await uploader.upload(recorder.blob, activeRecordingId, recorder.mimeType, recorder.duration, recorder.audioBlob, recorder.audioMimeType);
    if (result) {
      setToast({ type: 'success', message: 'Kayit basariyla yuklendi.' });
      recorder.resetRecording();
      setPreviewUrl(null);
      setActiveRecordingId(null);
      fetchRecordings({ search: searchQuery, status: statusFilter });
    }
  };

  const handleDiscardRecording = async () => {
    if (activeRecordingId) {
      await supabase.from('screen_recordings').update({ status: 'cancelled' }).eq('id', activeRecordingId);
    }
    recorder.resetRecording();
    setPreviewUrl(null);
    setActiveRecordingId(null);
  };

  const handleWatch = async (rec: ScreenRecording) => {
    if (!rec.storage_path) {
      setToast({ type: 'error', message: 'Bu kaydin dosya yolu yok. Yukleme tamamlanmamis olabilir.' });
      return;
    }
    const url = await getSignedUrl(rec.storage_path);
    if (url) {
      setPlayerModal({ recording: rec, url });
    } else {
      setToast({ type: 'error', message: 'Video URL olusturulamadi. Bu kaydi goruntuleme yetkiniz olmayabilir veya dosya bulunamadi.' });
    }
  };

  const handleDownload = async (rec: ScreenRecording) => {
    if (!rec.storage_path) return;
    const url = await getSignedUrl(rec.storage_path);
    if (url) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `${rec.title}.webm`;
      a.click();
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      await deleteRecording(deleteConfirm);
      setToast({ type: 'success', message: 'Kayit silindi.' });
      fetchRecordings({ search: searchQuery, status: statusFilter }, page);
    } catch (err: any) {
      setToast({ type: 'error', message: err.message });
    }
    setDeleting(false);
    setDeleteConfirm(null);
  };

  const handleEdit = async () => {
    if (!editModal) return;
    try {
      await updateRecording(editModal.id, { title: editTitle, description: editDesc || null });
      setToast({ type: 'success', message: 'Kayit guncellendi.' });
      setEditModal(null);
      fetchRecordings({ search: searchQuery, status: statusFilter }, page);
    } catch (err: any) {
      setToast({ type: 'error', message: err.message });
    }
  };

  const handleSearch = () => {
    fetchRecordings({ search: searchQuery, status: statusFilter }, 0);
  };

  const handleAIScore = async (rec: ScreenRecording) => {
    if (aiScoringId) return;
    setAiScoringId(rec.id);
    setToast(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Oturum bulunamadi.');
      const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/analyze-screen-recording`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ recording_id: rec.id }),
      });
      const body = await resp.json();
      if (!resp.ok || !body?.success) {
        throw new Error(body?.error || `AI skorlama basarisiz (${resp.status})`);
      }
      setAiResult({
        recording: rec,
        total_score: body.total_score,
        max_total: body.max_total,
        percentage: body.percentage,
        summary: body.summary,
        sentiment: body.sentiment,
        criteria_scores: body.criteria_scores ?? [],
        keywords: body.keywords ?? [],
        recommendations: body.recommendations ?? [],
      });
      setToast({ type: 'success', message: `AI skorlama tamamlandi: ${body.total_score}/${body.max_total}` });
    } catch (err: any) {
      setToast({ type: 'error', message: err.message ?? 'AI skorlama basarisiz.' });
    }
    setAiScoringId(null);
  };

  const canCreate = hasPermission('sarecorder.recordings.create');
  const canDelete = hasPermission('sarecorder.recordings.delete_own') || hasPermission('sarecorder.recordings.delete_all');
  const canDownload = hasPermission('sarecorder.recordings.download');

  if (!recorder.isSupported) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-8 text-center">
          <Monitor className="w-12 h-12 text-amber-500 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-amber-900 mb-2">Tarayici Desteklenmiyor</h2>
          <p className="text-sm text-amber-700">
            Bu tarayici ekran kaydi ozelligini desteklemiyor. Guncel Google Chrome veya Microsoft Edge kullanmanizi oneririz.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[100] flex items-center gap-3 px-5 py-3 rounded-xl shadow-lg border ${
          toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm font-medium">{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Active Recording Bar */}
      {recorder.isRecording && (
        <div className="sticky top-0 z-50 bg-red-600 text-white rounded-2xl px-6 py-4 flex items-center justify-between shadow-lg animate-pulse-slow">
          <div className="flex items-center gap-4">
            <div className="w-3 h-3 bg-white rounded-full animate-pulse" />
            <span className="font-semibold text-sm">Ekran kaydi devam ediyor</span>
            <span className="font-mono text-lg bg-white/20 px-3 py-1 rounded-lg">{formatDuration(recorder.duration)}</span>
          </div>
          <div className="flex items-center gap-3">
            {recorder.isPaused ? (
              <button onClick={recorder.resumeRecording} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors text-sm font-medium">
                <Play className="w-4 h-4" /> Devam
              </button>
            ) : (
              <button onClick={recorder.pauseRecording} className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors text-sm font-medium">
                <Pause className="w-4 h-4" /> Duraklat
              </button>
            )}
            <button onClick={handleStopRecording} className="flex items-center gap-2 px-4 py-2 bg-white text-red-600 hover:bg-red-50 rounded-lg transition-colors text-sm font-bold">
              <Square className="w-4 h-4" /> Bitir
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            <Monitor className="w-7 h-7 text-sky-500" />
            Ekran Kayitlari
          </h1>
          <p className="text-sm text-slate-500 mt-1">Ekran kayitlarinizi olusturun ve yonetin</p>
        </div>
        {canCreate && (
          <button
            onClick={handleStartClick}
            disabled={recorder.isRecording}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-sky-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CircleDot className="w-4 h-4" />
            Yeni Kayit Baslat
          </button>
        )}
      </div>

      {/* Recording Error */}
      {recorder.error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-red-700">{recorder.error}</p>
        </div>
      )}

      {/* Preview after recording */}
      {previewUrl && recorder.blob && !recorder.isRecording && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Kayit Onizleme</h3>
          <video src={previewUrl} controls className="w-full max-h-[400px] rounded-xl bg-black mb-4" />
          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-500">
              Sure: {formatDuration(recorder.duration)} | Boyut: {formatFileSize(recorder.blob.size)}
            </div>
            <div className="flex items-center gap-3">
              <button onClick={handleDiscardRecording} className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-50 transition-colors flex items-center gap-2">
                <Trash2 className="w-4 h-4" /> Sil
              </button>
              <button
                onClick={handleUpload}
                disabled={uploader.uploading}
                className="px-5 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 text-white rounded-xl text-sm font-semibold hover:shadow-lg transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {uploader.uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploader.uploading ? 'Yukleniyor...' : 'Kaydi Yukle'}
              </button>
            </div>
          </div>
          {uploader.error && (
            <div className="mt-3 bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-sm text-red-700">
              {uploader.error}
            </div>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Kayit ara..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); fetchRecordings({ search: searchQuery, status: e.target.value }, 0); }}
            className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 outline-none bg-white"
          >
            <option value="">Tum Durumlar</option>
            <option value="completed">Tamamlandi</option>
            <option value="uploading">Yukleniyor</option>
            <option value="failed">Basarisiz</option>
            <option value="cancelled">Iptal</option>
          </select>
          <button onClick={handleSearch} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-medium text-slate-700 transition-colors flex items-center gap-2">
            <Filter className="w-4 h-4" /> Filtrele
          </button>
        </div>
      </div>

      {/* Recordings List */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 text-sky-500 animate-spin" />
          </div>
        ) : recordings.length === 0 ? (
          <div className="text-center py-16">
            <FileVideo className="w-14 h-14 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Henuz kayit yok</p>
            <p className="text-xs text-slate-400 mt-1">Yeni bir ekran kaydi baslatin</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Baslik</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Kullanici</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Sure</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Boyut</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Durum</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Tarih</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-slate-500 uppercase">Islemler</th>
                  </tr>
                </thead>
                <tbody>
                  {recordings.map(rec => (
                    <tr key={rec.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-medium text-sm text-slate-900">{rec.title}</div>
                        {rec.description && <div className="text-xs text-slate-400 mt-0.5 truncate max-w-[200px]">{rec.description}</div>}
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">{rec.user_full_name || rec.user_email || '-'}</td>
                      <td className="px-5 py-4 text-sm text-slate-600 font-mono">{formatDuration(rec.duration_seconds)}</td>
                      <td className="px-5 py-4 text-sm text-slate-600">{formatFileSize(rec.file_size_bytes)}</td>
                      <td className="px-5 py-4">{getStatusBadge(rec.status)}</td>
                      <td className="px-5 py-4 text-sm text-slate-500">{new Date(rec.created_at).toLocaleDateString('tr-TR')}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          {rec.status === 'completed' && (
                            <>
                              <button onClick={() => handleWatch(rec)} className="p-2 text-slate-400 hover:text-sky-500 hover:bg-sky-50 rounded-lg transition-colors" title="Izle">
                                <Eye className="w-4 h-4" />
                              </button>
                              {canDownload && (
                                <button onClick={() => handleDownload(rec)} className="p-2 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 rounded-lg transition-colors" title="Indir">
                                  <Download className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => handleAIScore(rec)}
                                disabled={aiScoringId === rec.id}
                                className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-wait"
                                title="AI ile Skorla"
                              >
                                {aiScoringId === rec.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                              </button>
                            </>
                          )}
                          <button onClick={() => { setEditModal(rec); setEditTitle(rec.title); setEditDesc(rec.description || ''); }} className="p-2 text-slate-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-colors" title="Duzenle">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            <button onClick={() => setDeleteConfirm(rec)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Sil">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalCount > PAGE_SIZE && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100">
                <span className="text-xs text-slate-500">{totalCount} kayittan {page * PAGE_SIZE + 1}-{Math.min((page + 1) * PAGE_SIZE, totalCount)} arasi</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchRecordings({ search: searchQuery, status: statusFilter }, page - 1)}
                    disabled={page === 0}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Onceki
                  </button>
                  <button
                    onClick={() => fetchRecordings({ search: searchQuery, status: statusFilter }, page + 1)}
                    disabled={(page + 1) * PAGE_SIZE >= totalCount}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Sonraki
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* KVKK Modal */}
      {showKvkk && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 p-6 border-b border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-800">KVKK Aydınlatma Metni</h3>
                <p className="text-xs text-slate-500">Kayda başlamadan önce lütfen okuyup onaylayın</p>
              </div>
              <button onClick={() => setShowKvkk(false)} className="ml-auto p-2 hover:bg-slate-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <ScrollText className="w-4 h-4 text-slate-500" />
                  <span className="text-sm font-medium text-slate-600">Kişisel Verilerin Korunması Kanunu</span>
                </div>
                <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line max-h-[40vh] overflow-y-auto pr-2 scrollbar-thin">
                  {KVKK_TEXT}
                </div>
              </div>

              <label className="flex items-start gap-3 mt-5 p-4 rounded-xl border-2 border-slate-200 hover:border-emerald-400 transition-colors cursor-pointer select-none group">
                <input
                  type="checkbox"
                  checked={kvkkAccepted}
                  onChange={(e) => setKvkkAccepted(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="text-sm text-slate-700 group-hover:text-slate-900 transition-colors">
                  Yukarıdaki KVKK aydınlatma metnini okudum, anladım ve ekran kaydı sürecinde kişisel verilerimin belirtilen şekilde işlenmesine <strong className="text-emerald-700">açık rıza gösteriyorum</strong>.
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 p-6 border-t border-slate-200 bg-slate-50/50 rounded-b-2xl">
              <button
                onClick={() => setShowKvkk(false)}
                className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
              >
                İptal
              </button>
              <button
                onClick={handleKvkkAccept}
                disabled={!kvkkAccepted || kvkkLogging}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors"
              >
                {kvkkLogging ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                Onaylıyorum ve Devam Et
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Consent Modal */}
      {showConsent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
                <Monitor className="w-5 h-5 text-sky-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Ekran Kaydi Baslat</h3>
                <p className="text-xs text-slate-500">Kayit ayarlarini yapilandirin</p>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-5">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-800">
                  Ekran kaydi baslatildiginda sectiginiz ekran, pencere veya sekmedeki goruntuler kaydedilecektir. Hassas veya kisisel bilgilerin gorunmediginden emin olun.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kayit Basligi *</label>
                <input
                  type="text"
                  value={consentConfig.title}
                  onChange={e => setConsentConfig(c => ({ ...c, title: e.target.value }))}
                  placeholder="ornek: Sprint Demo Kaydi"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Aciklama</label>
                <textarea
                  value={consentConfig.description}
                  onChange={e => setConsentConfig(c => ({ ...c, description: e.target.value }))}
                  rows={2}
                  placeholder="Kayit ile ilgili notlar..."
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Session ID (opsiyonel)</label>
                <input
                  type="text"
                  value={consentConfig.sessionId}
                  onChange={e => setConsentConfig(c => ({ ...c, sessionId: e.target.value }))}
                  placeholder="Ilgili oturum kimlik numarasi"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-3 p-3 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors">
                  <input
                    type="checkbox"
                    checked={consentConfig.screenAudio}
                    onChange={e => setConsentConfig(c => ({ ...c, screenAudio: e.target.checked }))}
                    className="w-4 h-4 text-sky-500 border-slate-300 rounded focus:ring-sky-500"
                  />
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-slate-500" />
                    <span className="text-sm text-slate-700">Ekran Sesi</span>
                  </div>
                </label>
                <label className="flex items-center gap-3 p-3 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors">
                  <input
                    type="checkbox"
                    checked={consentConfig.microphone}
                    onChange={e => setConsentConfig(c => ({ ...c, microphone: e.target.checked }))}
                    className="w-4 h-4 text-sky-500 border-slate-300 rounded focus:ring-sky-500"
                  />
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4 text-slate-500" />
                    <span className="text-sm text-slate-700">Mikrofon</span>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <button onClick={() => setShowConsent(false)} className="px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors">
                Vazgec
              </button>
              <button onClick={handleConsentConfirm} className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:shadow-lg transition-all">
                Ekran Sec ve Kaydi Baslat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Player Modal */}
      {playerModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900">{playerModal.recording.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatDuration(playerModal.recording.duration_seconds)} | {formatFileSize(playerModal.recording.file_size_bytes)}
                </p>
              </div>
              <button onClick={() => { setPlayerModal(null); if (videoRef.current) videoRef.current.pause(); }} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="bg-black relative">
              <video
                ref={videoRef}
                src={playerModal.url}
                controls
                controlsList="nodownload"
                preload="metadata"
                playsInline
                className="w-full max-h-[70vh]"
                onError={(e) => {
                  console.error('Video playback error:', e);
                  setToast({ type: 'error', message: 'Video oynatilamadi. Dosya bozuk olabilir veya format desteklenmiyor.' });
                }}
              >
                <source src={playerModal.url} type={playerModal.recording.mime_type || 'video/webm'} />
                Tarayiciniz bu video formatini desteklemiyor.
              </video>
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-3 border-t border-slate-100">
              <button
                onClick={() => handleAIScore(playerModal.recording)}
                disabled={aiScoringId === playerModal.recording.id}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-sky-500 to-emerald-500 rounded-xl hover:from-sky-600 hover:to-emerald-600 transition-colors disabled:opacity-60"
              >
                {aiScoringId === playerModal.recording.id ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Analiz ediliyor...</>
                ) : (
                  <><Sparkles className="w-4 h-4" /> AI ile Skorla</>
                )}
              </button>
              {canDownload && (
                <button onClick={() => handleDownload(playerModal.recording)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
                  <Download className="w-4 h-4" /> Indir
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI Score Result Modal */}
      {aiResult && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[65] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-sky-500 to-emerald-500 text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">AI Kalite Skorlamasi</h3>
                  <p className="text-xs opacity-90 truncate max-w-md">{aiResult.recording.title}</p>
                </div>
              </div>
              <button onClick={() => setAiResult(null)} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between p-5 bg-gradient-to-br from-sky-50 to-emerald-50 border border-sky-100 rounded-2xl">
                <div>
                  <p className="text-xs font-semibold text-sky-700 uppercase tracking-wide mb-1">Toplam Puan</p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-slate-900">{aiResult.total_score}</span>
                    <span className="text-lg text-slate-500">/ {aiResult.max_total}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-1">Basari</p>
                  <div className="text-4xl font-bold text-emerald-600">%{aiResult.percentage}</div>
                </div>
              </div>

              {aiResult.summary && (
                <div>
                  <h4 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                    <Info className="w-4 h-4 text-slate-500" /> Ozet
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{aiResult.summary}</p>
                </div>
              )}

              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-3">Kriter Bazli Puanlar</h4>
                <div className="space-y-3">
                  {aiResult.criteria_scores.map(cs => {
                    const pct = cs.max_score > 0 ? Math.round((cs.score / cs.max_score) * 100) : 0;
                    const barColor = pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500';
                    return (
                      <div key={cs.criteria_id} className="p-4 border border-slate-100 rounded-xl">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-semibold text-slate-800">{cs.name}</span>
                          <span className="text-sm font-bold text-slate-900">{cs.score}<span className="text-slate-400 font-normal"> / {cs.max_score}</span></span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
                          <div className={`h-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
                        </div>
                        {cs.notes && <p className="text-xs text-slate-500 leading-relaxed">{cs.notes}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {aiResult.recommendations.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-slate-900 mb-2">Gelistirme Onerileri</h4>
                  <ul className="space-y-1.5">
                    {aiResult.recommendations.map((r, i) => (
                      <li key={i} className="text-sm text-slate-600 flex items-start gap-2">
                        <span className="text-sky-500 mt-1">•</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {aiResult.keywords.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-slate-900 mb-2">Anahtar Kelimeler</h4>
                  <div className="flex flex-wrap gap-2">
                    {aiResult.keywords.map((k, i) => (
                      <span key={i} className="px-3 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">{k}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end px-6 py-3 border-t border-slate-100">
              <button onClick={() => setAiResult(null)} className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors">
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl">
            <div className="text-center">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="font-bold text-slate-900 mb-2">Kaydi Sil</h3>
              <p className="text-sm text-slate-500 mb-6">
                "{deleteConfirm.title}" kaydini silmek istediginize emin misiniz? Bu islem geri alinamaz.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
                  Vazgec
                </button>
                <button onClick={handleDelete} disabled={deleting} className="px-5 py-2.5 text-sm font-semibold text-white bg-red-500 rounded-xl hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2">
                  {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Sil
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="font-bold text-slate-900 mb-4">Kaydi Duzenle</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Baslik</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Aciklama</label>
                <textarea
                  value={editDesc}
                  onChange={e => setEditDesc(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400 outline-none resize-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <button onClick={() => setEditModal(null)} className="px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors">
                Vazgec
              </button>
              <button onClick={handleEdit} className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-sky-500 to-cyan-500 rounded-xl hover:shadow-lg transition-all">
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
