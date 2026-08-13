import { useNavigate } from 'react-router-dom';
import { Video, Play, Clock, TrendingUp, Plus, FileVideo, UserCircle, FolderOpen } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export function SavatarDashboard() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalVideos: 0,
    draftVideos: 0,
    completedVideos: 0,
    totalDuration: 0,
  });
  const [recentVideos, setRecentVideos] = useState<any[]>([]);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      const { data: videos } = await supabase
        .from('savatar_videos')
        .select('*')
        .eq('tenant_id', userProfile?.tenant_id)
        .order('created_at', { ascending: false })
        .limit(6);

      if (videos) {
        setRecentVideos(videos);
        setStats({
          totalVideos: videos.length,
          draftVideos: videos.filter(v => v.status === 'draft').length,
          completedVideos: videos.filter(v => v.status === 'completed').length,
          totalDuration: videos.reduce((sum, v) => sum + (v.duration || 0), 0),
        });
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const quickActions = [
    {
      title: language === 'tr' ? 'Yeni Video' : 'New Video',
      description: language === 'tr' ? 'Hızlı video oluştur' : 'Create quick video',
      icon: Play,
      color: 'from-indigo-600 to-blue-500',
      action: () => navigate('/savatar/create')
    },
    {
      title: language === 'tr' ? 'Avatar Seç' : 'Choose Avatar',
      description: language === 'tr' ? 'Avatar kütüphanesine göz at' : 'Browse avatar library',
      icon: UserCircle,
      color: 'from-emerald-600 to-teal-500',
      action: () => navigate('/savatar/avatars')
    },
    {
      title: language === 'tr' ? 'Projeler' : 'Projects',
      description: language === 'tr' ? 'Projelerinizi yönetin' : 'Manage your projects',
      icon: FolderOpen,
      color: 'from-violet-600 to-purple-500',
      action: () => navigate('/savatar/projects')
    },
    {
      title: language === 'tr' ? 'Videolarım' : 'My Videos',
      description: language === 'tr' ? 'Tüm videoları görüntüle' : 'View all videos',
      icon: FileVideo,
      color: 'from-amber-600 to-orange-500',
      action: () => navigate('/savatar/videos')
    }
  ];

  const statCards = [
    {
      title: language === 'tr' ? 'Toplam Video' : 'Total Videos',
      value: stats.totalVideos,
      icon: Video,
      color: 'from-blue-600 to-cyan-500',
      bgColor: 'from-blue-50 to-cyan-50'
    },
    {
      title: language === 'tr' ? 'Taslaklar' : 'Drafts',
      value: stats.draftVideos,
      icon: Clock,
      color: 'from-amber-600 to-orange-500',
      bgColor: 'from-amber-50 to-orange-50'
    },
    {
      title: language === 'tr' ? 'Tamamlanan' : 'Completed',
      value: stats.completedVideos,
      icon: TrendingUp,
      color: 'from-emerald-600 to-teal-500',
      bgColor: 'from-emerald-50 to-teal-50'
    },
    {
      title: language === 'tr' ? 'Toplam Süre' : 'Total Duration',
      value: `${Math.floor(stats.totalDuration / 60)}m`,
      icon: Play,
      color: 'from-indigo-600 to-purple-500',
      bgColor: 'from-indigo-50 to-purple-50'
    }
  ];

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
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">
          {language === 'tr' ? 'Video Üretim Paneli' : 'Video Production Dashboard'}
        </h1>
        <p className="text-slate-600">
          {language === 'tr'
            ? 'Videolarınızı yönetin ve yeni içerikler oluşturun'
            : 'Manage your videos and create new content'}
        </p>
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {quickActions.map((action, index) => {
          const Icon = action.icon;
          return (
            <button
              key={index}
              onClick={action.action}
              className="group bg-white rounded-2xl p-6 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:border-indigo-200 text-left"
            >
              <div className={`w-12 h-12 bg-gradient-to-br ${action.color} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                <Icon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1">{action.title}</h3>
              <p className="text-sm text-slate-600">{action.description}</p>
            </button>
          );
        })}
      </div>

      {/* Stats Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className={`bg-gradient-to-br ${stat.bgColor} rounded-2xl p-6 border-2 border-slate-200`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`w-10 h-10 bg-gradient-to-br ${stat.color} rounded-xl flex items-center justify-center`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 mb-1">{stat.value}</div>
              <div className="text-sm text-slate-600">{stat.title}</div>
            </div>
          );
        })}
      </div>

      {/* Recent Videos */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {language === 'tr' ? 'Son Videolar' : 'Recent Videos'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {language === 'tr' ? 'En son oluşturduğunuz videolar' : 'Your most recent videos'}
            </p>
          </div>
          <button
            onClick={() => navigate('/savatar/videos')}
            className="text-indigo-600 hover:text-indigo-700 font-semibold text-sm"
          >
            {language === 'tr' ? 'Tümünü Gör' : 'View All'}
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="text-slate-600 mt-4">{language === 'tr' ? 'Yükleniyor...' : 'Loading...'}</p>
          </div>
        ) : recentVideos.length === 0 ? (
          <div className="p-12 text-center">
            <Video className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              {language === 'tr' ? 'Henüz video yok' : 'No videos yet'}
            </h3>
            <p className="text-slate-600 mb-6">
              {language === 'tr'
                ? 'İlk videonuzu oluşturmak için başlayın'
                : 'Get started by creating your first video'}
            </p>
            <button
              onClick={() => navigate('/savatar/create')}
              className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-xl transition-all duration-300 inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              {language === 'tr' ? 'Video Oluştur' : 'Create Video'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {recentVideos.map((video) => (
              <div
                key={video.id}
                className="p-6 hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => navigate(`/savatar/videos/${video.id}`)}
              >
                <div className="flex items-center gap-4">
                  <div className="w-32 h-20 bg-gradient-to-br from-slate-200 to-slate-300 rounded-lg flex items-center justify-center flex-shrink-0">
                    {video.thumbnail_url ? (
                      <img src={video.thumbnail_url} alt={video.video_title} className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      <Play className="w-8 h-8 text-slate-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-semibold text-slate-900 mb-1 truncate">{video.video_title}</h3>
                    <div className="flex items-center gap-4 text-sm text-slate-600">
                      <span>{video.avatar_name || 'No avatar'}</span>
                      <span>•</span>
                      <span>{video.language || 'en'}</span>
                      <span>•</span>
                      <span>{Math.floor((video.duration || 0) / 60)}:{String((video.duration || 0) % 60).padStart(2, '0')}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {getStatusBadge(video.status)}
                    <span className="text-sm text-slate-500">
                      {new Date(video.created_at).toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
