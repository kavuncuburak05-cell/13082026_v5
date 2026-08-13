import { Link, useLocation, useParams, Outlet } from 'react-router-dom';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard, BookOpen, Play, Target, Brain, Trophy,
  Award, UsersRound, Route, BarChart3, Send, Store,
  LogOut, Menu, X, ChevronDown, User, Settings, TrendingUp,
  Globe, Loader2, Video, GraduationCap, ClipboardList, HelpCircle,
  Medal, Radio, GitCompare, Shield,
  Gauge, FileBarChart, Map, Compass
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabase';

interface TenantBranding {
  tenant_name: string;
  logo_url: string | null;
  client_logo_url: string | null;
  play_logo_url: string | null;
}

export default function PlayLayout() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const location = useLocation();
  const { user, userProfile, signOut, hasPermission } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({});
  const [langOpen, setLangOpen] = useState(false);
  const [branding, setBranding] = useState<TenantBranding | null>(null);

  const basePath = `/play/${tenantSlug}`;
  const tr = language === 'tr';

  useEffect(() => {
    document.title = 'ixPlay';
    return () => { document.title = 'SAIPATH'; };
  }, []);

  useEffect(() => {
    if (user && userProfile?.tenant_id) {
      loadBranding();
    }
  }, [user, userProfile?.tenant_id]);

  const loadBranding = async () => {
    if (!userProfile?.tenant_id) return;
    const { data } = await supabase
      .from('tenants')
      .select('tenant_name, logo_url, client_logo_url, play_logo_url')
      .eq('id', userProfile.tenant_id)
      .maybeSingle();
    if (data) setBranding(data);
  };

  const handleSignOut = async () => {
    await signOut();
  };

  const getPlanBadgeColor = (plan: string) => {
    const planLower = plan?.toLowerCase();
    if (planLower === 'premium' || planLower === 'enterprise') return 'bg-gradient-to-r from-amber-400 to-orange-500 text-white';
    if (planLower === 'pro') return 'bg-gradient-to-r from-blue-500 to-blue-600 text-white';
    return 'bg-gray-100 text-gray-700';
  };

  const sections = [
    {
      title: tr ? 'Simülasyon' : 'Simulation',
      icon: BookOpen,
      items: [
        { name: tr ? 'Genel Görünüm' : 'Dashboard', path: `${basePath}/overview`, icon: LayoutDashboard, show: hasPermission('roleplay.overview.view') },
        { name: tr ? 'Senaryolar' : 'Scenarios', path: `${basePath}/scenarios`, icon: BookOpen, show: hasPermission('roleplay.scenarios.view') },
        { name: tr ? 'Senaryo Marketi' : 'Marketplace', path: `${basePath}/marketplace`, icon: Store, show: hasPermission('roleplay.marketplace.view') },
        { name: tr ? 'Görev Atama' : 'Task Assignment', path: `${basePath}/task-assignment`, icon: Send, show: hasPermission('roleplay.task_assignment.view') },
        { name: tr ? 'Oturumlar' : 'Sessions', path: `${basePath}/sessions`, icon: Play, show: hasPermission('roleplay.sessions.view') },
        { name: tr ? 'Takım Simülasyonları' : 'Team Simulations', path: `${basePath}/team`, icon: UsersRound, show: hasPermission('roleplay.team.view') },
        { name: tr ? 'Sonuçlar' : 'Results', path: `${basePath}/results`, icon: Target, show: hasPermission('roleplay.results.view') },
        { name: tr ? 'Oturum Karşılaştırma' : 'Compare Sessions', path: `${basePath}/playback-comparison`, icon: GitCompare, show: hasPermission('roleplay.playback_comparison.view') },
        { name: tr ? 'Canlı Koçluk' : 'Live Coaching', path: `${basePath}/live-coaching`, icon: Radio, show: hasPermission('roleplay.live_coaching.view') },
      ],
    },
    {
      title: tr ? 'Akademi' : 'Academy',
      icon: GraduationCap,
      items: [
        { name: tr ? 'Egitim Videolari' : 'Training Videos', path: `${basePath}/training-videos`, icon: Video, show: hasPermission('roleplay.training_videos.view') },
        { name: tr ? 'Egitim Ata' : 'Assign Training', path: `${basePath}/training-assignment`, icon: ClipboardList, show: hasPermission('roleplay.training_videos.create') },
        { name: tr ? 'Egitimlerim' : 'My Training', path: `${basePath}/my-training`, icon: GraduationCap, show: hasPermission('roleplay.training_videos.view') },
        { name: tr ? 'Quizler' : 'Quizzes', path: `${basePath}/quizzes`, icon: HelpCircle, show: hasPermission('roleplay.training_videos.create') },
        { name: tr ? 'Quiz Atama' : 'Quiz Assignment', path: `${basePath}/quiz-assignment`, icon: Send, show: hasPermission('roleplay.training_videos.create') },
        { name: tr ? 'Quiz Havuzu' : 'Quiz Pool', path: `${basePath}/quiz-pool`, icon: HelpCircle, show: hasPermission('roleplay.training_videos.view') },
        { name: tr ? 'Quizlerim' : 'My Quizzes', path: `${basePath}/my-quizzes`, icon: HelpCircle, show: hasPermission('roleplay.training_videos.view') },
      ],
    },
    {
      title: tr ? 'Performans' : 'Performance',
      icon: TrendingUp,
      items: [
        { name: tr ? 'Analitik' : 'Analytics', path: `${basePath}/analytics`, icon: Brain, show: hasPermission('roleplay.analytics.view') },
        { name: tr ? 'Liderlik Tablosu' : 'Leaderboard', path: `${basePath}/leaderboard`, icon: Trophy, show: hasPermission('roleplay.leaderboard.view') },
        { name: tr ? 'Benchmark' : 'Benchmark', path: `${basePath}/benchmark`, icon: BarChart3, show: hasPermission('roleplay.benchmark.view') },
        { name: tr ? 'Gelişim Planları' : 'Dev Plans', path: `${basePath}/development`, icon: Route, show: hasPermission('roleplay.development.view') },
        { name: tr ? 'Sertifikalar' : 'Certificates', path: `${basePath}/certificates`, icon: Award, show: hasPermission('roleplay.certificates.view') },
        { name: tr ? 'Rozetler' : 'Badges', path: `${basePath}/badges`, icon: Medal, show: hasPermission('roleplay.badges.view') },
      ],
    },
    {
      title: tr ? 'Mentor' : 'Mentor',
      icon: Compass,
      items: [
        { name: tr ? 'Adaptif Zorluk' : 'Adaptive Difficulty', path: `${basePath}/adaptive-difficulty`, icon: Gauge, show: hasPermission('roleplay.adaptive_difficulty.view') },
        { name: tr ? 'Öğrenme Yolları' : 'Learning Paths', path: `${basePath}/learning-paths`, icon: Map, show: hasPermission('roleplay.learning_paths.view') },
        { name: tr ? 'Profil Karnesi' : 'Employee Report', path: `${basePath}/employee-report`, icon: ClipboardList, show: hasPermission('roleplay.executive_summary.view') },
        { name: tr ? 'Yönetici Raporu' : 'Executive Summary', path: `${basePath}/executive-summary`, icon: FileBarChart, show: hasPermission('roleplay.executive_summary.view') },
      ],
    },
  ];

  const toggleSection = (idx: number) => {
    setOpenSections(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`
        w-64 bg-slate-950 border-r border-white/5
        fixed left-0 top-0 h-screen flex flex-col z-50
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="p-3 border-b border-slate-700/50 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2.5 w-full p-1.5">
              {branding?.play_logo_url ? (
                <img
                  src={branding.play_logo_url}
                  alt={branding.tenant_name || 'ixPlay'}
                  className="h-8 w-auto max-w-[140px] object-contain"
                />
              ) : branding?.client_logo_url ? (
                <img
                  src={branding.client_logo_url}
                  alt={branding.tenant_name || 'ixPlay'}
                  className="h-8 w-auto max-w-[140px] object-contain"
                />
              ) : (
                <div className="flex-1 min-w-0">
                  <h1 className="text-base font-bold text-white truncate">ixPlay</h1>
                  <p className="text-[10px] text-slate-400 truncate">
                    {branding?.tenant_name || (tr ? 'Simülasyon Platformu' : 'Simulation Platform')}
                  </p>
                </div>
              )}
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white transition-colors ml-2"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="bg-slate-800/50 rounded-lg p-2.5 backdrop-blur-sm border border-slate-700/50">
            <div className="flex items-center space-x-2.5">
              <div className="flex-shrink-0 h-9 w-9 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-sm">
                  {userProfile?.full_name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {userProfile?.full_name || user?.email?.split('@')[0]}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <div className={`text-[10px] font-bold px-1.5 py-0.5 rounded inline-block ${getPlanBadgeColor(userProfile?.plan_type || 'free')}`}>
                    {userProfile?.plan_type?.toUpperCase() || 'FREE'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-2 relative">
            <button
              onClick={() => setLangOpen(!langOpen)}
              className="flex items-center space-x-2 w-full px-3 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 transition-all border border-slate-700/50"
            >
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs font-medium text-slate-200 flex-1 text-left">
                {language === 'tr' ? 'Turkce' : 'English'}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${langOpen ? 'rotate-180' : ''}`} />
            </button>

            {langOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setLangOpen(false)}
                />
                <div className="absolute top-full left-0 right-0 mt-2 bg-slate-800 rounded-lg shadow-xl border border-slate-700 overflow-hidden z-50">
                  <button
                    onClick={() => {
                      setLanguage('tr');
                      setLangOpen(false);
                    }}
                    className={`w-full px-4 py-2.5 text-left hover:bg-slate-700 transition-colors text-sm flex items-center gap-2 ${
                      language === 'tr' ? 'text-blue-400 font-semibold bg-slate-700/50' : 'text-slate-300'
                    }`}
                  >
                    <span>Turkce</span>
                  </button>
                  <button
                    onClick={() => {
                      setLanguage('en');
                      setLangOpen(false);
                    }}
                    className={`w-full px-4 py-2.5 text-left hover:bg-slate-700 transition-colors text-sm flex items-center gap-2 ${
                      language === 'en' ? 'text-blue-400 font-semibold bg-slate-700/50' : 'text-slate-300'
                    }`}
                  >
                    <span>English</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <nav className="flex-1 p-3 overflow-y-auto overflow-x-hidden min-h-0" style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 transparent' }}>
          <div className="space-y-4">
            {sections.map((section, sIdx) => {
              const isOpen = openSections[sIdx] !== false;
              return (
                <div key={sIdx} className="pb-2 border-b border-slate-700/30 last:border-b-0">
                  <button
                    onClick={() => toggleSection(sIdx)}
                    className="flex items-center justify-between w-full px-3 py-2.5 mb-2 rounded-xl hover:bg-slate-800/50 transition-all group"
                  >
                    <div className="flex items-center space-x-2.5">
                      <section.icon className="w-4 h-4 text-blue-400 transition-transform group-hover:scale-110" />
                      <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                        {section.title}
                      </h3>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <div className={`space-y-1 overflow-hidden transition-all duration-200 ${
                    isOpen ? 'max-h-[800px] opacity-100' : 'max-h-0 opacity-0'
                  }`}>
                    {section.items.filter(i => i.show).map(item => {
                      const active = location.pathname === item.path;
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setSidebarOpen(false)}
                          className={`
                            group flex items-center space-x-3 px-3 py-3 rounded-xl
                            transition-all duration-200 relative overflow-hidden
                            ${active
                              ? 'bg-gradient-to-r from-sky-600 to-cyan-500 text-white shadow-lg shadow-sky-500/20'
                              : 'text-slate-300 hover:bg-slate-800/50 hover:text-white hover:translate-x-1'
                            }
                          `}
                        >
                          {active && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-white rounded-r-full" />
                          )}
                          <Icon className={`w-5 h-5 flex-shrink-0 transition-all group-hover:scale-110 ${active ? 'text-white' : 'text-slate-400 group-hover:text-white'}`} />
                          <span className={`text-sm truncate flex-1 min-w-0 ${active ? 'font-semibold' : 'font-medium'}`}>{item.name}</span>
                          {active && (
                            <div className="flex-shrink-0 ml-1">
                              <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                            </div>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </nav>

        <div className="p-3 border-t border-slate-700/50 flex-shrink-0 space-y-2">
          <Link
            to={`${basePath}/security`}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center space-x-3 px-3 py-3 rounded-xl w-full transition-all group ${
              location.pathname === `${basePath}/security`
                ? 'bg-sky-600/20 text-sky-300 border border-sky-500/30'
                : 'text-slate-400 hover:bg-slate-800/50 hover:text-white border border-transparent'
            }`}
          >
            <Shield className="w-5 h-5 transition-transform group-hover:scale-110" />
            <span className="text-sm font-medium">{tr ? 'Guvenlik' : 'Security'}</span>
          </Link>
          <button
            onClick={handleSignOut}
            className="flex items-center space-x-3 px-3 py-3 rounded-xl w-full text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all group border border-red-500/20 hover:border-red-500/40"
          >
            <LogOut className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
            <span className="text-sm font-medium">{tr ? 'Cikis Yap' : 'Logout'}</span>
          </button>
        </div>
      </aside>

      <button
        onClick={() => setSidebarOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-30 p-2.5 bg-white rounded-xl shadow-lg border border-slate-200 hover:bg-slate-50 transition-colors"
      >
        <Menu className="w-5 h-5 text-slate-700" />
      </button>

      <div className="lg:ml-64 flex-1 w-full">
        <main className="p-3 lg:p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
