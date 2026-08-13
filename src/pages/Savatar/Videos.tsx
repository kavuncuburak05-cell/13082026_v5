import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Play, Download, Trash2, Eye, X, CreditCard as Edit2, RefreshCw, Loader2, Key } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface Video {
  id: string;
  video_title: string;
  video_url: string | null;
  thumbnail_url: string | null;
  status: 'draft' | 'processing' | 'completed' | 'failed';
  avatar_name: string;
  language: string;
  duration: number | null;
  quality: string;
  script: string;
  colossyan_job_id: string | null;
  colossyan_video_id: string | null;
  created_at: string;
  error_message?: string;
}

export function SavatarVideos() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { userProfile, hasPermission } = useAuth();
  const canDelete = hasPermission('savatar.videos.delete');
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [hasColossyanKey, setHasColossyanKey] = useState(false);
  const [checkingApiKey, setCheckingApiKey] = useState(true);

  const [viewingVideo, setViewingVideo] = useState<Video | null>(null);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editScript, setEditScript] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [checkingAll, setCheckingAll] = useState(false);

  useEffect(() => {
    checkApiKey();
    loadVideos();
  }, [userProfile?.tenant_id]);

  const checkApiKey = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      const { data } = await supabase
        .from('tenants')
        .select('colossyan_api_key')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      setHasColossyanKey(!!data?.colossyan_api_key);
    } catch (error) {
      console.error('Error checking API key:', error);
    } finally {
      setCheckingApiKey(false);
    }
  };

  useEffect(() => {
    const processingCount = videos.filter(v => v.status === 'processing').length;
    if (processingCount === 0) return;

    console.log(`Setting up polling for ${processingCount} processing videos`);

    const interval = setInterval(async () => {
      console.log('Auto-checking processing videos...');
      const processingVideos = videos.filter(v => v.status === 'processing');

      for (const video of processingVideos) {
        await handleCheckStatus(video);
      }
    }, 30000);

    return () => {
      console.log('Cleanup: stopping video polling');
      clearInterval(interval);
    };
  }, [videos.map(v => `${v.id}-${v.status}`).join(',')]);

  const loadVideos = async () => {
    if (!userProfile?.tenant_id) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('savatar_videos')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading videos:', error);
      } else if (data) {
        setVideos(data as Video[]);
      }
    } catch (error) {
      console.error('Error loading videos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckAllProcessing = async () => {
    const processingVideos = videos.filter(v => v.status === 'processing');
    if (processingVideos.length === 0) {
      alert(language === 'tr' ? 'İşlenecek video yok' : 'No videos to check');
      return;
    }

    setCheckingAll(true);
    try {
      console.log(`Manually checking ${processingVideos.length} processing videos...`);

      for (const video of processingVideos) {
        await handleCheckStatus(video);
      }

      setTimeout(() => {
        const stillProcessing = videos.filter(v => v.status === 'processing').length;
        if (stillProcessing > 0) {
          alert(language === 'tr'
            ? `Kontrol tamamlandı. ${stillProcessing} video hala işleniyor.`
            : `Check complete. ${stillProcessing} videos still processing.`);
        } else {
          alert(language === 'tr'
            ? 'Tüm videolar tamamlandı!'
            : 'All videos completed!');
        }
      }, 1000);
    } catch (error) {
      console.error('Error checking all videos:', error);
      alert(language === 'tr' ? 'Videolar kontrol edilirken hata oluştu' : 'Error checking videos');
    } finally {
      setCheckingAll(false);
    }
  };

  const handleCheckStatus = async (video: Video) => {
    try {
      console.log(`Checking status for video: ${video.video_title}`, {
        job_id: video.colossyan_job_id,
        video_id: video.colossyan_video_id,
        current_status: video.status
      });

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.error('No session found');
        return;
      }

      const jobId = video.colossyan_job_id;
      const videoId = video.colossyan_video_id;

      if (!jobId && !videoId) {
        console.error('No job_id or video_id found for video:', video.video_title);
        return;
      }

      const params = new URLSearchParams();
      if (jobId) params.append('job_id', jobId);
      if (videoId) params.append('video_id', videoId);

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/check-colossyan-video?${params.toString()}`;

      const response = await fetch(apiUrl, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        console.error('Check status failed:', response.status);
        return;
      }

      const result = await response.json();
      console.log('Check status response:', result);

      if (result.updated) {
        const { data: updatedVideo } = await supabase
          .from('savatar_videos')
          .select('*')
          .eq('id', video.id)
          .maybeSingle();

        if (updatedVideo) {
          console.log('Updating video in state:', updatedVideo.status);
          setVideos(prevVideos =>
            prevVideos.map(v => v.id === video.id ? updatedVideo as Video : v)
          );
        }
      }
    } catch (error) {
      console.error('Error checking video status:', error);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!confirm(language === 'tr' ? 'Bu videoyu silmek istediğinizden emin misiniz?' : 'Are you sure you want to delete this video?')) {
      return;
    }

    try {
      await supabase
        .from('savatar_videos')
        .delete()
        .eq('id', videoId);

      setVideos(videos.filter(v => v.id !== videoId));
      alert(language === 'tr' ? 'Video silindi' : 'Video deleted');
    } catch (error) {
      console.error('Error deleting video:', error);
      alert(language === 'tr' ? 'Video silinirken hata oluştu' : 'Error deleting video');
    }
  };

  const handleDeleteAllVideos = async () => {
    const confirmMessage = language === 'tr'
      ? `Tüm videoları (${videos.length} adet) silmek istediğinizden emin misiniz? Bu işlem geri alınamaz!`
      : `Are you sure you want to delete all videos (${videos.length})? This action cannot be undone!`;

    if (!confirm(confirmMessage)) {
      return;
    }

    try {
      await supabase
        .from('savatar_videos')
        .delete()
        .eq('tenant_id', userProfile?.tenant_id);

      setVideos([]);
      alert(language === 'tr' ? 'Tüm videolar silindi' : 'All videos deleted');
    } catch (error) {
      console.error('Error deleting all videos:', error);
      alert(language === 'tr' ? 'Videolar silinirken hata oluştu' : 'Error deleting videos');
    }
  };

  const handleEditVideo = (video: Video) => {
    setEditingVideo(video);
    setEditTitle(video.video_title);
    setEditScript(video.script);
  };

  const handleSaveEdit = async () => {
    if (!editingVideo || !editTitle || !editScript) return;

    try {
      setSavingEdit(true);

      await supabase
        .from('savatar_videos')
        .update({
          video_title: editTitle,
          script: editScript,
          updated_at: new Date().toISOString()
        })
        .eq('id', editingVideo.id);

      setVideos(videos.map(v =>
        v.id === editingVideo.id
          ? { ...v, video_title: editTitle, script: editScript }
          : v
      ));

      setEditingVideo(null);
      alert(language === 'tr' ? 'Video güncellendi' : 'Video updated');
    } catch (error) {
      console.error('Error updating video:', error);
      alert(language === 'tr' ? 'Video güncellenirken hata oluştu' : 'Error updating video');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDownloadVideo = async (video: Video) => {
    if (!video.video_url) return;

    try {
      const response = await fetch(video.video_url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${video.video_title}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error downloading video:', error);
      alert(language === 'tr' ? 'Video indirilirken hata oluştu' : 'Error downloading video');
    }
  };

  const filteredVideos = videos.filter(video => {
    const matchesSearch = video.video_title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || video.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: { color: 'bg-slate-100 text-slate-700', text: language === 'tr' ? 'Taslak' : 'Draft' },
      processing: { color: 'bg-blue-100 text-blue-700', text: language === 'tr' ? 'İşleniyor' : 'Processing' },
      completed: { color: 'bg-green-100 text-green-700', text: language === 'tr' ? 'Tamamlandı' : 'Completed' },
      failed: { color: 'bg-red-100 text-red-700', text: language === 'tr' ? 'Başarısız' : 'Failed' }
    };
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;
    return <span className={`px-3 py-1 rounded-full text-xs font-semibold ${config.color}`}>{config.text}</span>;
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            {language === 'tr' ? 'Videolarım' : 'My Videos'}
          </h1>
          <p className="text-slate-600">
            {language === 'tr' ? 'Colossyan ile oluşturduğunuz videoları görüntüleyin ve yönetin' : 'View and manage videos created with Colossyan'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {videos.some(v => v.status === 'processing') && (
            <button
              onClick={handleCheckAllProcessing}
              disabled={checkingAll}
              className="bg-blue-50 text-blue-600 px-6 py-3 rounded-xl font-semibold hover:bg-blue-100 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {checkingAll ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {language === 'tr' ? 'Kontrol Ediliyor...' : 'Checking...'}
                </>
              ) : (
                <>
                  <RefreshCw className="w-5 h-5" />
                  {language === 'tr' ? 'Tümünü Kontrol Et' : 'Check All'}
                </>
              )}
            </button>
          )}
          {videos.length > 0 && canDelete && (
            <button
              onClick={handleDeleteAllVideos}
              className="bg-red-50 text-red-600 px-6 py-3 rounded-xl font-semibold hover:bg-red-100 transition-all flex items-center gap-2"
            >
              <Trash2 className="w-5 h-5" />
              {language === 'tr' ? 'Tümünü Sil' : 'Delete All'}
            </button>
          )}
          <button
            onClick={() => navigate('/savatar/create')}
            className="bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-xl transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            {language === 'tr' ? 'Yeni Video' : 'New Video'}
          </button>
        </div>
      </div>

      {!checkingApiKey && !hasColossyanKey && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-2xl shadow-lg p-6 mb-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <Key className="w-6 h-6 text-amber-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-amber-900 mb-2">
                {language === 'tr' ? 'Colossyan API Anahtarı Gerekli' : 'Colossyan API Key Required'}
              </h3>
              <p className="text-amber-800 mb-4">
                {language === 'tr'
                  ? 'Video oluşturmak için önce Colossyan API anahtarınızı kaydetmelisiniz. API anahtarınızı Video Studio oluşturma sayfasından kaydedebilirsiniz.'
                  : 'To create videos, you need to save your Colossyan API key first. You can save your API key from the Video Studio creation page.'}
              </p>
              <button
                onClick={() => navigate('/savatar/create')}
                className="bg-gradient-to-r from-amber-600 to-orange-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg transition-all inline-flex items-center gap-2"
              >
                <Key className="w-5 h-5" />
                {language === 'tr' ? 'API Anahtarı Ekle' : 'Add API Key'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 mb-6 p-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={language === 'tr' ? 'Video ara...' : 'Search videos...'}
              className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">{language === 'tr' ? 'Tüm Durumlar' : 'All Status'}</option>
            <option value="draft">{language === 'tr' ? 'Taslak' : 'Draft'}</option>
            <option value="processing">{language === 'tr' ? 'İşleniyor' : 'Processing'}</option>
            <option value="completed">{language === 'tr' ? 'Tamamlandı' : 'Completed'}</option>
            <option value="failed">{language === 'tr' ? 'Başarısız' : 'Failed'}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
          <Loader2 className="w-12 h-12 text-blue-600 mx-auto mb-4 animate-spin" />
          <p className="text-slate-600">{language === 'tr' ? 'Yükleniyor...' : 'Loading...'}</p>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
          <Play className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 mb-2">
            {language === 'tr' ? 'Video bulunamadı' : 'No videos found'}
          </h3>
          <p className="text-slate-600 mb-6">
            {hasColossyanKey
              ? (language === 'tr' ? 'İlk videonuzu oluşturmak için başlayın' : 'Get started by creating your first video')
              : (language === 'tr' ? 'Video oluşturmak için önce Colossyan API anahtarınızı ekleyin' : 'Add your Colossyan API key first to create videos')
            }
          </p>
          <button
            onClick={() => navigate(hasColossyanKey ? '/savatar/studio' : '/savatar/create')}
            className="bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-xl transition-all inline-flex items-center gap-2"
          >
            {hasColossyanKey ? (
              <>
                <Plus className="w-5 h-5" />
                {language === 'tr' ? 'Video Oluştur' : 'Create Video'}
              </>
            ) : (
              <>
                <Key className="w-5 h-5" />
                {language === 'tr' ? 'API Anahtarı Ekle' : 'Add API Key'}
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => (
            <div key={video.id} className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden group hover:shadow-2xl transition-all">
              <div className="aspect-video bg-gradient-to-br from-slate-200 to-slate-300 flex items-center justify-center relative">
                {video.thumbnail_url ? (
                  <img src={video.thumbnail_url} alt={video.video_title} className="w-full h-full object-cover" />
                ) : (
                  <Play className="w-16 h-16 text-slate-500" />
                )}
                {video.status === 'completed' && (
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                    <button
                      onClick={() => setViewingVideo(video)}
                      className="w-16 h-16 bg-white rounded-full flex items-center justify-center transform scale-0 group-hover:scale-100 transition-transform shadow-xl hover:scale-110"
                    >
                      <Play className="w-8 h-8 text-blue-600 ml-1" />
                    </button>
                  </div>
                )}
                {video.status === 'processing' && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <div className="text-center text-white">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                      <p className="text-sm font-semibold">{language === 'tr' ? 'İşleniyor...' : 'Processing...'}</p>
                    </div>
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-slate-900 flex-1 pr-2">{video.video_title}</h3>
                  {getStatusBadge(video.status)}
                </div>
                <div className="text-sm text-slate-600 mb-3">
                  <p>{video.avatar_name} • {video.language}</p>
                  {video.duration && (
                    <p>{Math.floor(video.duration / 60)}:{String(video.duration % 60).padStart(2, '0')} • {video.quality}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {video.status === 'completed' && (
                    <>
                      <button
                        onClick={() => setViewingVideo(video)}
                        className="flex-1 bg-blue-50 text-blue-600 px-3 py-2 rounded-lg hover:bg-blue-100 transition-all flex items-center justify-center gap-1 text-sm font-semibold"
                      >
                        <Eye className="w-4 h-4" />
                        {language === 'tr' ? 'İzle' : 'Watch'}
                      </button>
                      <button
                        onClick={() => handleDownloadVideo(video)}
                        className="px-3 py-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {video.status === 'processing' && (
                    <button
                      onClick={() => handleCheckStatus(video)}
                      className="flex-1 bg-blue-50 text-blue-600 px-3 py-2 rounded-lg hover:bg-blue-100 transition-all flex items-center justify-center gap-1 text-sm font-semibold"
                    >
                      <RefreshCw className="w-4 h-4" />
                      {language === 'tr' ? 'Kontrol Et' : 'Check Status'}
                    </button>
                  )}
                  <button
                    onClick={() => handleEditVideo(video)}
                    className="px-3 py-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {canDelete && (
                    <button
                      onClick={() => handleDeleteVideo(video.id)}
                      className="px-3 py-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {viewingVideo && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={() => setViewingVideo(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">{viewingVideo.video_title}</h2>
              <button
                onClick={() => setViewingVideo(null)}
                className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-4 bg-black">
              <video
                src={viewingVideo.video_url || ''}
                controls
                autoPlay
                className="w-full rounded-lg"
              />
            </div>
            <div className="p-4 bg-slate-50">
              <div className="text-sm text-slate-600">
                <p className="mb-2"><strong>{language === 'tr' ? 'Avatar:' : 'Avatar:'}</strong> {viewingVideo.avatar_name}</p>
                <p className="mb-2"><strong>{language === 'tr' ? 'Dil:' : 'Language:'}</strong> {viewingVideo.language}</p>
                <p className="mb-2"><strong>{language === 'tr' ? 'Format:' : 'Format:'}</strong> {viewingVideo.quality}</p>
                {viewingVideo.colossyan_job_id && (
                  <p className="mb-2 text-xs"><strong>Job ID:</strong> {viewingVideo.colossyan_job_id}</p>
                )}
                {viewingVideo.colossyan_video_id && (
                  <p className="mb-2 text-xs"><strong>Video ID:</strong> {viewingVideo.colossyan_video_id}</p>
                )}
                <p><strong>{language === 'tr' ? 'Script:' : 'Script:'}</strong></p>
                <p className="text-slate-700 mt-1 p-3 bg-white rounded-lg">{viewingVideo.script}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingVideo && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={() => setEditingVideo(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Edit2 className="w-6 h-6 text-white" />
                <h2 className="text-xl font-bold text-white">
                  {language === 'tr' ? 'Video Düzenle' : 'Edit Video'}
                </h2>
              </div>
              <button
                onClick={() => setEditingVideo(null)}
                className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {language === 'tr' ? 'Video Başlığı' : 'Video Title'}
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border-2 border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {language === 'tr' ? 'Script' : 'Script'}
                </label>
                <textarea
                  value={editScript}
                  onChange={(e) => setEditScript(e.target.value)}
                  rows={8}
                  className="w-full px-4 py-3 rounded-lg border-2 border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleSaveEdit}
                  disabled={savingEdit}
                  className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {language === 'tr' ? 'Kaydediliyor...' : 'Saving...'}
                    </>
                  ) : (
                    <>
                      {language === 'tr' ? 'Kaydet' : 'Save'}
                    </>
                  )}
                </button>
                <button
                  onClick={() => setEditingVideo(null)}
                  className="px-6 py-3 border-2 border-slate-300 text-slate-700 rounded-xl font-semibold hover:bg-slate-50 transition-all"
                >
                  {language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
