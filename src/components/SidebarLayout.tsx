import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FileText, User, Shield, ShieldCheck, LogOut, ChevronDown, Upload, DollarSign, Globe, Calendar, CalendarCheck, PhoneCall, Bot, MessageSquare, Menu, X, BarChart3, FileBarChart, Brain, Settings, Pickaxe, Database, CircleUser as UserCircle, Activity, Video, Play, Users, TrendingUp, Mail, Key, Building2, Mic, BookOpen, Target, Award, Send, Trophy, UsersRound, Route, Store, GraduationCap, ClipboardList, HelpCircle, Medal, Radio, GitCompare, Gauge, Map, Compass, Download, Languages, Zap, Settings2, Package, Webhook, Sparkles, Monitor, PieChart, CheckSquare, Cpu, BookMarked, UserX, TrendingDown, Tags } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useProduct } from '../contexts/ProductContext';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { PRODUCT_MODULES, MODULE_VISIBILITY_MAP } from '../utils/permissionDefinitions';
import LiveChat from './LiveChat';
import logoWebsite from '../assets/logo_website.png';

interface TenantInfo {
  tenant_name: string;
  logo_url?: string | null;
}

export function SidebarLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { user, userProfile, signOut, hasPermission } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { selectedProduct, setSelectedProduct, modulePermissions, loadingPermissions } = useProduct();
  const [langOpen, setLangOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({});
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(null);
  const navigate = useNavigate();

  const routePermissionMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const product of PRODUCT_MODULES) {
      for (const screen of product.screens) {
        const viewPerm = screen.permissions.find(p => p.key.endsWith('.view'));
        if (viewPerm) {
          map[screen.route] = viewPerm.key;
        }
      }
    }
    map['/profile'] = 'settings.profile.view';
    map['/api-keys'] = 'settings.api_keys.view';
    map['/financial'] = 'settings.financial.view';
    map['/admin'] = 'admin.users.view';
    return map;
  }, []);

  const canViewModule = (moduleKey: string): boolean => {
    if (!modulePermissions) return false;
    const tenantEnabled = modulePermissions[moduleKey as keyof typeof modulePermissions];
    if (!tenantEnabled) return false;
    const visibilityKey = MODULE_VISIBILITY_MAP[moduleKey];
    if (!visibilityKey) return true;
    return hasPermission(visibilityKey);
  };

  const canViewRoute = (path: string): boolean => {
    const permKey = routePermissionMap[path];
    if (!permKey) return true;
    return hasPermission(permKey);
  };

  useEffect(() => {
    const fetchTenantInfo = async () => {
      if (!userProfile?.tenant_id) return;

      try {
        const { data, error } = await supabase
          .from('tenants')
          .select('tenant_name, logo_url')
          .eq('id', userProfile.tenant_id)
          .maybeSingle();

        if (error) throw error;
        if (data) {
          setTenantInfo(data);
        }
      } catch (error) {
        console.error('Error fetching tenant info:', error);
      }
    };

    fetchTenantInfo();
  }, [userProfile?.tenant_id]);

  const toggleSection = (index: number) => {
    setOpenSections(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const getPlanBadgeColor = (plan: string) => {
    const planLower = plan?.toLowerCase();
    if (planLower === 'premium' || planLower === 'enterprise') return 'bg-gradient-to-r from-amber-400 to-orange-500 text-white';
    if (planLower === 'pro') return 'bg-gradient-to-r from-blue-500 to-blue-600 text-white';
    return 'bg-gray-100 text-gray-700';
  };

  const getSanalyzerSections = () => [
    {
      title: language === 'tr' ? 'Data Analizi' : 'Data Analysis',
      icon: BarChart3,
      items: [
        {
          name: language === 'tr' ? 'Genel Görünüm' : 'Dashboard',
          path: '/dashboard',
          icon: LayoutDashboard,
          show: true
        },
        {
          name: language === 'tr' ? 'Analizi Başlat' : 'Start Analysis',
          path: '/start-analysis',
          icon: Upload,
          show: true
        }
      ]
    },
    {
      title: language === 'tr' ? 'Raporlar' : 'Reports',
      icon: FileBarChart,
      items: [
        {
          name: language === 'tr' ? 'Data Analiz Sonuçları' : 'Data Analysis Results',
          path: '/analysis-results',
          icon: FileText,
          show: true
        }
      ]
    },
    {
      title: language === 'tr' ? 'AI Agent' : 'AI Agent',
      icon: Brain,
      items: [
        {
          name: language === 'tr' ? 'Asistan Tasarla' : 'Design Assistant',
          path: '/agent-designer',
          icon: Bot,
          show: canViewModule('module_sai_agent') && (userProfile?.role === 'superadmin' || userProfile?.role === 'admin')
        },
        {
          name: language === 'tr' ? 'Ses Kütüphanesi' : 'Voice Library',
          path: '/voice-library',
          icon: Mic,
          show: canViewModule('module_sai_agent')
        },
        {
          name: language === 'tr' ? 'Arama Planla' : 'Schedule Call',
          path: '/interview-scheduler',
          icon: Calendar,
          show: canViewModule('module_sai_agent')
        },
        {
          name: language === 'tr' ? 'Randevu Planla' : 'Schedule Appointment',
          path: '/appointment-scheduler',
          icon: CalendarCheck,
          show: canViewModule('module_sai_agent')
        },
        {
          name: language === 'tr' ? 'Anket Arama' : 'Survey Call',
          path: '/survey-call',
          icon: PhoneCall,
          show: canViewModule('module_sai_agent')
        },
        {
          name: 'SAI Demos',
          path: '/sai-demos',
          icon: Play,
          show: canViewModule('module_sai_agent')
        }
      ]
    },
    {
      title: language === 'tr' ? 'Raporlar' : 'Reports',
      icon: FileBarChart,
      items: [
        {
          name: language === 'tr' ? 'AI Mülakat Sonuçları' : 'AI Interview Results',
          path: '/ai-mulakat-sonuclari',
          icon: Brain,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'İnsan Kaynakları' : 'Human Resources'
        },
        {
          name: language === 'tr' ? 'SAI Dashboard' : 'SAI Dashboard',
          path: '/interview-results',
          icon: PhoneCall,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'Genel' : 'General'
        },
        {
          name: language === 'tr' ? 'SAI Analytics' : 'SAI Analytics',
          path: '/sai-analytics',
          icon: Brain,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'Genel' : 'General'
        },
        {
          name: language === 'tr' ? 'Sasistan A' : 'Sasistan A',
          path: '/conversation-logs',
          icon: MessageSquare,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'Genel' : 'General'
        },
        {
          name: language === 'tr' ? 'Sasistan B' : 'Sasistan B',
          path: '/sai-reports',
          icon: PhoneCall,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'Genel' : 'General'
        },
        {
          name: 'AI CRM',
          path: '/ai-crm-reports',
          icon: MessageSquare,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'Genel' : 'General'
        },
        {
          name: language === 'tr' ? 'Randevu Takip' : 'Appointment Tracking',
          path: '/appointment-tracking',
          icon: Calendar,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'Randevu' : 'Appointments'
        },
        {
          name: language === 'tr' ? 'Kurulum Operasyonu' : 'Installation Operation',
          path: '/installation-operation',
          icon: ClipboardList,
          show: canViewModule('module_sai_agent'),
          subgroup: language === 'tr' ? 'Randevu' : 'Appointments'
        }
      ]
    },
    {
      title: language === 'tr' ? 'Yönetim' : 'Management',
      icon: Settings,
      items: [
        {
          name: language === 'tr' ? 'Profil' : 'Profile',
          path: '/profile',
          icon: User,
          show: true
        },
        {
          name: language === 'tr' ? 'Lisans Yönetimi' : 'License Management',
          path: '/financial',
          icon: DollarSign,
          show: userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'API Yönetimi' : 'API Management',
          path: '/api-keys',
          icon: Key,
          show: true
        },
        {
          name: language === 'tr' ? 'Admin Panel' : 'Admin Panel',
          path: '/admin',
          icon: Shield,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        }
      ]
    }
  ];

  const getSataMinerSections = () => [
    {
      title: language === 'tr' ? 'Veri Madenciliği' : 'Data Mining',
      icon: Pickaxe,
      items: [
        {
          name: 'Sata Miner',
          path: '/sata-miner',
          icon: Pickaxe,
          show: true
        },
        {
          name: language === 'tr' ? 'Firmalar' : 'Companies',
          path: '/sata-miner/companies',
          icon: Building2,
          show: true
        },
        {
          name: language === 'tr' ? 'Analiz Sonuçları' : 'Analysis Results',
          path: '/sata-miner/results',
          icon: BarChart3,
          show: true
        },
        {
          name: language === 'tr' ? 'Veri Etiketleme' : 'Data Labeling',
          path: '/sata-miner/data-labeling',
          icon: Tags,
          show: true
        },
        {
          name: language === 'tr' ? 'Etiketleme Raporu' : 'Labeling Dashboard',
          path: '/sata-miner/labeling-dashboard',
          icon: BarChart3,
          show: true
        }
      ]
    },
    {
      title: 'Saliytics',
      icon: Activity,
      items: [
        {
          name: language === 'tr' ? 'Genel Bakış' : 'Overview',
          path: '/saliytcs',
          icon: Activity,
          show: canViewModule('module_saliytcs')
        },
        {
          name: language === 'tr' ? 'Eğitim Modelleri' : 'Training Models',
          path: '/saliytcs/models',
          icon: Brain,
          show: canViewModule('module_saliytcs')
        },
        {
          name: language === 'tr' ? 'Model Analizi' : 'Model Analysis',
          path: '/saliytcs/analyze',
          icon: Target,
          show: canViewModule('module_saliytcs')
        },
        {
          name: language === 'tr' ? 'Analiz Raporlari' : 'Analysis Reports',
          path: '/saliytcs/reports',
          icon: Download,
          show: canViewModule('module_saliytcs')
        }
      ]
    },
    {
      title: language === 'tr' ? 'Yönetim' : 'Management',
      icon: Settings,
      items: [
        {
          name: language === 'tr' ? 'Profil' : 'Profile',
          path: '/profile',
          icon: User,
          show: true
        },
        {
          name: language === 'tr' ? 'Lisans Yönetimi' : 'License Management',
          path: '/financial',
          icon: DollarSign,
          show: userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'API Yönetimi' : 'API Management',
          path: '/api-keys',
          icon: Key,
          show: true
        },
        {
          name: language === 'tr' ? 'Admin Panel' : 'Admin Panel',
          path: '/admin',
          icon: Shield,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        }
      ]
    }
  ];

  const getSavatarSections = () => [
    {
      title: language === 'tr' ? 'Video Üretimi' : 'Video Production',
      icon: Video,
      items: [
        {
          name: language === 'tr' ? 'Genel Görünüm' : 'Dashboard',
          path: '/savatar/dashboard',
          icon: LayoutDashboard,
          show: true
        },
        {
          name: language === 'tr' ? 'Video Oluştur' : 'Create Video',
          path: '/savatar/create',
          icon: Play,
          show: true
        },
        {
          name: language === 'tr' ? 'Videolarım' : 'My Videos',
          path: '/savatar/videos',
          icon: Video,
          show: true
        },
        {
          name: language === 'tr' ? 'Projelerim' : 'My Projects',
          path: '/savatar/projects',
          icon: Database,
          show: true
        }
      ]
    },
    {
      title: 'AI Influencer',
      icon: Sparkles,
      items: [
        {
          name: language === 'tr' ? 'Influencer Tasarla' : 'Design Influencer',
          path: '/savatar/ai-influencer',
          icon: Sparkles,
          show: true
        }
      ]
    },
    {
      title: language === 'tr' ? 'Yönetim' : 'Management',
      icon: Settings,
      items: [
        {
          name: language === 'tr' ? 'Profil' : 'Profile',
          path: '/profile',
          icon: User,
          show: true
        },
        {
          name: language === 'tr' ? 'Lisans Yönetimi' : 'License Management',
          path: '/financial',
          icon: DollarSign,
          show: userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'API Yönetimi' : 'API Management',
          path: '/api-keys',
          icon: Key,
          show: true
        },
        {
          name: language === 'tr' ? 'Admin Panel' : 'Admin Panel',
          path: '/admin',
          icon: Shield,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        }
      ]
    }
  ];

  const getSAForceSections = () => [
    {
      title: language === 'tr' ? 'CRM' : 'CRM',
      icon: Users,
      items: [
        {
          name: language === 'tr' ? 'Genel Görünüm' : 'Dashboard',
          path: '/saforce/overview',
          icon: LayoutDashboard,
          show: true
        },
        {
          name: language === 'tr' ? 'Müşteriler' : 'Customers',
          path: '/saforce/customers',
          icon: Users,
          show: true
        },
        {
          name: language === 'tr' ? 'Fırsatlar' : 'Deals',
          path: '/saforce/deals',
          icon: TrendingUp,
          show: true
        },
        {
          name: language === 'tr' ? 'Aktiviteler' : 'Activities',
          path: '/saforce/activities',
          icon: Activity,
          show: true
        }
      ]
    },
    {
      title: language === 'tr' ? 'Mail Otomasyon' : 'Mail Automation',
      icon: Mail,
      items: [
        {
          name: language === 'tr' ? 'E-Posta Pazarlama' : 'Email Marketing',
          path: '/saforce/email-marketing',
          icon: Mail,
          show: true
        },
        {
          name: language === 'tr' ? 'Email Gönder' : 'Send Email',
          path: '/saforce/email-send',
          icon: Send,
          show: true
        },
        {
          name: language === 'tr' ? 'Gönderi Takibi' : 'Send Tracker',
          path: '/saforce/email-send-tracker',
          icon: ClipboardList,
          show: true
        }
      ]
    },
    {
      title: 'Performance & Incentive',
      icon: Award,
      items: [
        { name: language === 'tr' ? 'Genel Görünüm' : 'Overview', path: '/performance/overview', icon: LayoutDashboard, show: true },
        { name: language === 'tr' ? 'Veri Yükleme' : 'Data Import', path: '/performance/data-import', icon: Upload, show: true },
        { name: language === 'tr' ? 'Doğrulama' : 'Validation', path: '/performance/validation', icon: FileBarChart, show: true },
        { name: language === 'tr' ? 'Hesaplamalar' : 'Calculations', path: '/performance/calculations', icon: BarChart3, show: true },
        { name: language === 'tr' ? 'Agent Karneleri' : 'Scorecards', path: '/performance/scorecards', icon: Target, show: true },
        { name: language === 'tr' ? 'Onay Merkezi' : 'Approval Center', path: '/performance/approval', icon: UserCircle, show: true },
        { name: language === 'tr' ? 'AI Koç' : 'AI Coach', path: '/performance/ai-coach', icon: Brain, show: true },
        { name: language === 'tr' ? 'Prim Sonuçları' : 'Premium Results', path: '/performance/premium-results', icon: DollarSign, show: true },
        { name: language === 'tr' ? 'KPI Ayarları' : 'KPI Settings', path: '/performance/kpi-settings', icon: Settings, show: true },
        { name: language === 'tr' ? 'Denetim Kaydı' : 'Audit Log', path: '/performance/audit-log', icon: FileText, show: true },
      ]
    },
    {
      title: language === 'tr' ? 'Yönetim' : 'Management',
      icon: Settings,
      items: [
        {
          name: language === 'tr' ? 'Profil' : 'Profile',
          path: '/profile',
          icon: User,
          show: true
        },
        {
          name: language === 'tr' ? 'Lisans Yönetimi' : 'License Management',
          path: '/financial',
          icon: DollarSign,
          show: userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'API Yönetimi' : 'API Management',
          path: '/api-keys',
          icon: Key,
          show: true
        },
        {
          name: language === 'tr' ? 'Admin Panel' : 'Admin Panel',
          path: '/admin',
          icon: Shield,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        }
      ]
    }
  ];

  const getRolePlaySections = () => [
    {
      title: language === 'tr' ? 'Simulasyon' : 'Simulation',
      icon: BookOpen,
      items: [
        { name: language === 'tr' ? 'Genel Görünüm' : 'Dashboard', path: '/roleplay/overview', icon: LayoutDashboard, show: hasPermission('roleplay.overview.view') },
        { name: language === 'tr' ? 'Senaryolar' : 'Scenarios', path: '/roleplay/scenarios', icon: BookOpen, show: hasPermission('roleplay.scenarios.view') },
        { name: language === 'tr' ? 'Senaryo Marketi' : 'Marketplace', path: '/roleplay/marketplace', icon: Store, show: hasPermission('roleplay.marketplace.view') },
        { name: language === 'tr' ? 'Görev Atama' : 'Task Assignment', path: '/roleplay/task-assignment', icon: Send, show: hasPermission('roleplay.task_assignment.view') },
        { name: language === 'tr' ? 'Oturumlar' : 'Sessions', path: '/roleplay/sessions', icon: Play, show: hasPermission('roleplay.sessions.view') },
        { name: language === 'tr' ? 'Takim Simulasyonlari' : 'Team Simulations', path: '/roleplay/team', icon: UsersRound, show: hasPermission('roleplay.team.view') },
        { name: language === 'tr' ? 'Sonuçlar' : 'Results', path: '/roleplay/results', icon: Target, show: hasPermission('roleplay.results.view') },
        { name: language === 'tr' ? 'Oturum Karşılaştırma' : 'Compare Sessions', path: '/roleplay/playback-comparison', icon: GitCompare, show: hasPermission('roleplay.playback_comparison.view') },
        { name: language === 'tr' ? 'Canlı Koçluk' : 'Live Coaching', path: '/roleplay/live-coaching', icon: Radio, show: hasPermission('roleplay.live_coaching.view') },
      ]
    },
    {
      title: language === 'tr' ? 'Akademi' : 'Academy',
      icon: GraduationCap,
      items: [
        { name: language === 'tr' ? 'Egitim Videolari' : 'Training Videos', path: '/roleplay/training-videos', icon: Video, show: hasPermission('roleplay.training_videos.view') },
        { name: language === 'tr' ? 'Egitim Ata' : 'Assign Training', path: '/roleplay/training-assignment', icon: ClipboardList, show: hasPermission('roleplay.training_videos.create') },
        { name: language === 'tr' ? 'Egitimlerim' : 'My Training', path: '/roleplay/my-training', icon: GraduationCap, show: hasPermission('roleplay.training_videos.view') },
        { name: language === 'tr' ? 'Quizler' : 'Quizzes', path: '/roleplay/quizzes', icon: HelpCircle, show: hasPermission('roleplay.training_videos.create') },
        { name: language === 'tr' ? 'Quiz Atama' : 'Quiz Assignment', path: '/roleplay/quiz-assignment', icon: Send, show: hasPermission('roleplay.training_videos.create') },
        { name: language === 'tr' ? 'Quiz Havuzu' : 'Quiz Pool', path: '/roleplay/quiz-pool', icon: HelpCircle, show: hasPermission('roleplay.training_videos.view') },
        { name: language === 'tr' ? 'Quizlerim' : 'My Quizzes', path: '/roleplay/my-quizzes', icon: HelpCircle, show: hasPermission('roleplay.training_videos.view') },
      ]
    },
    {
      title: language === 'tr' ? 'Performans' : 'Performance',
      icon: TrendingUp,
      items: [
        { name: language === 'tr' ? 'Analitik' : 'Analytics', path: '/roleplay/analytics', icon: Brain, show: hasPermission('roleplay.analytics.view') },
        { name: language === 'tr' ? 'Liderlik Tablosu' : 'Leaderboard', path: '/roleplay/leaderboard', icon: Trophy, show: hasPermission('roleplay.leaderboard.view') },
        { name: language === 'tr' ? 'Benchmark' : 'Benchmark', path: '/roleplay/benchmark', icon: BarChart3, show: hasPermission('roleplay.benchmark.view') },
        { name: language === 'tr' ? 'Gelisim Planlari' : 'Dev Plans', path: '/roleplay/development', icon: Route, show: hasPermission('roleplay.development.view') },
        { name: language === 'tr' ? 'Sertifikalar' : 'Certificates', path: '/roleplay/certificates', icon: Award, show: hasPermission('roleplay.certificates.view') },
        { name: language === 'tr' ? 'Rozetler' : 'Badges', path: '/roleplay/badges', icon: Medal, show: hasPermission('roleplay.badges.view') },
      ]
    },
    {
      title: language === 'tr' ? 'Mentor' : 'Mentor',
      icon: Compass,
      items: [
        { name: language === 'tr' ? 'Adaptif Zorluk' : 'Adaptive Difficulty', path: '/roleplay/adaptive-difficulty', icon: Gauge, show: hasPermission('roleplay.adaptive_difficulty.view') },
        { name: language === 'tr' ? 'Öğrenme Yolları' : 'Learning Paths', path: '/roleplay/learning-paths', icon: Map, show: hasPermission('roleplay.learning_paths.view') },
        { name: language === 'tr' ? 'Profil Karnesi' : 'Employee Report', path: '/roleplay/employee-report', icon: ClipboardList, show: hasPermission('roleplay.executive_summary.view') },
        { name: language === 'tr' ? 'Yönetici Raporu' : 'Executive Summary', path: '/roleplay/executive-summary', icon: FileBarChart, show: hasPermission('roleplay.executive_summary.view') },
      ]
    },
    {
      title: language === 'tr' ? 'Yönetim' : 'Management',
      icon: Settings,
      items: [
        {
          name: language === 'tr' ? 'Profil' : 'Profile',
          path: '/profile',
          icon: User,
          show: true
        },
        {
          name: language === 'tr' ? 'Lisans Yönetimi' : 'License Management',
          path: '/financial',
          icon: DollarSign,
          show: userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'API Yönetimi' : 'API Management',
          path: '/api-keys',
          icon: Key,
          show: true
        },
        {
          name: language === 'tr' ? 'Admin Panel' : 'Admin Panel',
          path: '/admin',
          icon: Shield,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'Veri Maskeleme' : 'Data Masking',
          path: '/roleplay/guardrails',
          icon: ShieldCheck,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        }
      ]
    }
  ];

  const getSanormalizSections = () => [
    {
      title: language === 'tr' ? 'Metin Normalizasyonu' : 'Text Normalization',
      icon: Languages,
      items: [
        {
          name: language === 'tr' ? 'Genel Bakış' : 'Overview',
          path: '/sanormaliz',
          icon: Languages,
          show: true
        },
        {
          name: language === 'tr' ? 'Yeni Analiz' : 'New Analysis',
          path: '/sanormaliz/analyze',
          icon: Zap,
          show: true
        },
        {
          name: language === 'tr' ? 'Sonuçlar' : 'Results',
          path: '/sanormaliz/results',
          icon: FileText,
          show: true
        },
        {
          name: language === 'tr' ? 'Sözlük' : 'Dictionary',
          path: '/sanormaliz/dictionary',
          icon: BookOpen,
          show: true
        },
        {
          name: language === 'tr' ? 'Kurallar' : 'Rules',
          path: '/sanormaliz/rules',
          icon: Settings2,
          show: true
        },
        {
          name: language === 'tr' ? 'Toplu İşleme' : 'Batch Processing',
          path: '/sanormaliz/batch',
          icon: FileText,
          show: true
        },
        {
          name: language === 'tr' ? 'Ses Analizi' : 'Audio Analysis',
          path: '/sanormaliz/audio',
          icon: Mic,
          show: userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'Sektör Paketleri' : 'Industry Packs',
          path: '/sanormaliz/industry-packs',
          icon: Package,
          show: true
        }
      ]
    },
    {
      title: language === 'tr' ? 'Analitik & İşbirliği' : 'Analytics & Collaboration',
      icon: BarChart3,
      items: [
        {
          name: language === 'tr' ? 'Raporlar' : 'Reports',
          path: '/sanormaliz/reports',
          icon: BarChart3,
          show: true
        },
        {
          name: language === 'tr' ? 'Takım' : 'Team',
          path: '/sanormaliz/team',
          icon: Users,
          show: true
        },
        {
          name: language === 'tr' ? 'API & Webhook' : 'API & Webhook',
          path: '/sanormaliz/api',
          icon: Webhook,
          show: true
        }
      ]
    },
    {
      title: language === 'tr' ? 'Yönetim' : 'Management',
      icon: Settings,
      items: [
        {
          name: language === 'tr' ? 'Profil' : 'Profile',
          path: '/profile',
          icon: User,
          show: true
        },
        {
          name: language === 'tr' ? 'API Anahtarları' : 'API Keys',
          path: '/api-keys',
          icon: Key,
          show: true
        },
        {
          name: language === 'tr' ? 'Yönetim Paneli' : 'Admin Panel',
          path: '/admin',
          icon: Shield,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        }
      ]
    }
  ];

  const getSaRecorderSections = () => [
    {
      title: language === 'tr' ? 'Dashboard' : 'Dashboard',
      icon: PieChart,
      items: [
        {
          name: language === 'tr' ? 'Genel Bakis' : 'Overview',
          path: '/sarecorder/dashboard',
          icon: PieChart,
          show: hasPermission('sarecorder.recordings.view')
        }
      ]
    },
    {
      title: language === 'tr' ? 'Gorusmeler' : 'Interviews',
      icon: Monitor,
      items: [
        {
          name: language === 'tr' ? 'Kayitlar' : 'Recordings',
          path: '/screen-recordings',
          icon: Monitor,
          show: hasPermission('sarecorder.recordings.view')
        },
        {
          name: language === 'tr' ? 'Kayit Kutuphanesi' : 'Recording Library',
          path: '/sarecorder/library',
          icon: Video,
          show: hasPermission('sarecorder.recordings.view')
        },
        {
          name: language === 'tr' ? 'Gorev Atama' : 'Task Assignment',
          path: '/sarecorder/assignments',
          icon: ClipboardList,
          show: hasPermission('sarecorder.assignments.view')
        },
        {
          name: language === 'tr' ? 'Kalite Kriterleri' : 'Quality Criteria',
          path: '/sarecorder/criteria',
          icon: Target,
          show: hasPermission('sarecorder.criteria.view')
        }
      ]
    },
    {
      title: language === 'tr' ? 'Analiz & Takip' : 'Analysis & Tracking',
      icon: Brain,
      items: [
        {
          name: language === 'tr' ? 'AI Analiz' : 'AI Analysis',
          path: '/sarecorder/ai-analysis',
          icon: Cpu,
          show: hasPermission('sarecorder.recordings.view')
        },
        {
          name: language === 'tr' ? 'Sonuc Takibi' : 'Outcome Tracking',
          path: '/sarecorder/outcomes',
          icon: TrendingUp,
          show: hasPermission('sarecorder.recordings.view')
        },
        {
          name: language === 'tr' ? 'Aksiyonlar' : 'Action Items',
          path: '/sarecorder/actions',
          icon: CheckSquare,
          show: hasPermission('sarecorder.recordings.view')
        },
        {
          name: language === 'tr' ? 'Ayrılma Riski Raporu' : 'Attrition Report',
          path: '/sarecorder/attrition-report',
          icon: TrendingDown,
          show: hasPermission('sarecorder.recordings.view')
        }
      ]
    },
    {
      title: language === 'tr' ? 'Kaynaklar' : 'Resources',
      icon: BookOpen,
      items: [
        {
          name: language === 'tr' ? 'Sablon & Rehber' : 'Playbooks',
          path: '/sarecorder/playbooks',
          icon: BookMarked,
          show: hasPermission('sarecorder.recordings.view')
        },
        {
          name: language === 'tr' ? 'Risk Profilleri' : 'Risk Profiles',
          path: '/sarecorder/risk-profiles',
          icon: UserX,
          show: hasPermission('sarecorder.recordings.view')
        },
        {
          name: language === 'tr' ? 'Toplanti Kaydedici' : 'Meeting Recorder',
          path: '/sarecorder/meetings',
          icon: Monitor,
          show: hasPermission('sarecorder.recordings.view')
        }
      ]
    },
    {
      title: language === 'tr' ? 'Yonetim' : 'Management',
      icon: Settings,
      items: [
        {
          name: language === 'tr' ? 'Profil' : 'Profile',
          path: '/profile',
          icon: User,
          show: true
        },
        {
          name: language === 'tr' ? 'Lisans Yonetimi' : 'License Management',
          path: '/financial',
          icon: DollarSign,
          show: userProfile?.role === 'superadmin'
        },
        {
          name: language === 'tr' ? 'API Yonetimi' : 'API Management',
          path: '/api-keys',
          icon: Key,
          show: true
        },
        {
          name: language === 'tr' ? 'Admin Panel' : 'Admin Panel',
          path: '/admin',
          icon: Shield,
          show: userProfile?.role === 'admin' || userProfile?.role === 'superadmin'
        }
      ]
    }
  ];

  const getMenuSections = () => {
    if (selectedProduct === 'Sata Miner') return getSataMinerSections();
    if (selectedProduct === 'Savatar') return getSavatarSections();
    if (selectedProduct === 'SAForce') return getSAForceSections();
    if (selectedProduct === 'SaiPlay') return getRolePlaySections();
    if (selectedProduct === 'Sanormaliz') return getSanormalizSections();
    if (selectedProduct === 'SaRecorder') return getSaRecorderSections();
    return getSanalyzerSections();
  };

  const menuSections = getMenuSections();

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        w-64 bg-slate-950 border-r border-white/5
        fixed left-0 top-0 h-screen flex flex-col z-50
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo Section */}
        <div className="p-3 border-b border-slate-700/50 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <div className="flex-1 relative">
              <button
                onClick={() => setProductMenuOpen(!productMenuOpen)}
                className="flex items-center space-x-2.5 w-full hover:bg-slate-800/50 p-2 rounded-lg transition-all group"
              >
                <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center overflow-hidden flex-shrink-0">
                  <img
                    src={tenantInfo?.logo_url || logoWebsite}
                    alt={tenantInfo?.tenant_name || selectedProduct}
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = logoWebsite;
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <h1 className="text-base font-bold text-white truncate">{selectedProduct}</h1>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform flex-shrink-0 ${
                      productMenuOpen ? 'rotate-180' : ''
                    }`} />
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    {selectedProduct === 'Sanalyzer' && (language === 'tr' ? 'Analiz Platformu' : 'Analytics Platform')}
                    {selectedProduct === 'Sata Miner' && (language === 'tr' ? 'Veri Madenciliği' : 'Data Mining')}
                    {selectedProduct === 'Savatar' && (language === 'tr' ? 'Video Platformu' : 'Video Platform')}
                    {selectedProduct === 'SAForce' && (language === 'tr' ? 'CRM Platformu' : 'CRM Platform')}
                    {selectedProduct === 'SaiPlay' && (language === 'tr' ? 'Simülasyon Platformu' : 'Simulation Platform')}
                    {selectedProduct === 'SaRecorder' && (language === 'tr' ? 'Ekran Kaydi' : 'Screen Recording')}
                  </p>
                </div>
              </button>

              {/* Product Selector Dropdown */}
              {productMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProductMenuOpen(false)}
                  />
                  <div className="absolute top-full left-0 right-0 mt-2 bg-slate-800 rounded-lg shadow-xl border border-slate-700 overflow-hidden z-50">
                    {canViewModule('module_sanalyzer') && (
                      <button
                        onClick={() => {
                          setSelectedProduct('Sanalyzer');
                          setProductMenuOpen(false);
                          navigate('/dashboard');
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-700 transition-colors flex items-center gap-3 ${
                          selectedProduct === 'Sanalyzer' ? 'bg-slate-700/50 border-l-4 border-blue-500' : ''
                        }`}
                      >
                        <BarChart3 className="w-5 h-5 text-blue-400" />
                        <div>
                          <div className={`font-semibold ${
                            selectedProduct === 'Sanalyzer' ? 'text-blue-400' : 'text-slate-200'
                          }`}>Sanalyzer</div>
                          <div className="text-xs text-slate-400">{language === 'tr' ? 'Analiz Platformu' : 'Analytics Platform'}</div>
                        </div>
                      </button>
                    )}
                    {canViewModule('module_sata_miner') && (
                      <button
                        onClick={() => {
                          setSelectedProduct('Sata Miner');
                          setProductMenuOpen(false);
                          navigate('/sata-miner');
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-700 transition-colors flex items-center gap-3 ${
                          selectedProduct === 'Sata Miner' ? 'bg-slate-700/50 border-l-4 border-green-500' : ''
                        }`}
                      >
                        <Pickaxe className="w-5 h-5 text-green-400" />
                        <div>
                          <div className={`font-semibold ${
                            selectedProduct === 'Sata Miner' ? 'text-green-400' : 'text-slate-200'
                          }`}>Sata Miner</div>
                          <div className="text-xs text-slate-400">{language === 'tr' ? 'Veri Madenciliği' : 'Data Mining'}</div>
                        </div>
                      </button>
                    )}
                    {canViewModule('module_savatar') && (
                      <button
                        onClick={() => {
                          setSelectedProduct('Savatar');
                          setProductMenuOpen(false);
                          navigate('/savatar/dashboard');
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-700 transition-colors flex items-center gap-3 ${
                          selectedProduct === 'Savatar' ? 'bg-slate-700/50 border-l-4 border-indigo-500' : ''
                        }`}
                      >
                        <Video className="w-5 h-5 text-indigo-400" />
                        <div>
                          <div className={`font-semibold ${
                            selectedProduct === 'Savatar' ? 'text-indigo-400' : 'text-slate-200'
                          }`}>Savatar</div>
                          <div className="text-xs text-slate-400">{language === 'tr' ? 'Video Platformu' : 'Video Platform'}</div>
                        </div>
                      </button>
                    )}
                    {canViewModule('module_saforce') && (
                      <button
                        onClick={() => {
                          setSelectedProduct('SAForce');
                          setProductMenuOpen(false);
                          navigate('/saforce/overview');
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-700 transition-colors flex items-center gap-3 ${
                          selectedProduct === 'SAForce' ? 'bg-slate-700/50 border-l-4 border-orange-500' : ''
                        }`}
                      >
                        <Users className="w-5 h-5 text-orange-400" />
                        <div>
                          <div className={`font-semibold ${
                            selectedProduct === 'SAForce' ? 'text-orange-400' : 'text-slate-200'
                          }`}>SAForce</div>
                          <div className="text-xs text-slate-400">{language === 'tr' ? 'CRM Platformu' : 'CRM Platform'}</div>
                        </div>
                      </button>
                    )}
                    {canViewModule('module_roleplay') && (
                      <button
                        onClick={() => {
                          setSelectedProduct('SaiPlay');
                          setProductMenuOpen(false);
                          navigate('/roleplay/overview');
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-700 transition-colors flex items-center gap-3 ${
                          selectedProduct === 'SaiPlay' ? 'bg-slate-700/50 border-l-4 border-rose-500' : ''
                        }`}
                      >
                        <BookOpen className="w-5 h-5 text-rose-400" />
                        <div>
                          <div className={`font-semibold ${
                            selectedProduct === 'SaiPlay' ? 'text-rose-400' : 'text-slate-200'
                          }`}>SaiPlay</div>
                          <div className="text-xs text-slate-400">{language === 'tr' ? 'Simülasyon Platformu' : 'Simulation Platform'}</div>
                        </div>
                      </button>
                    )}
                    {canViewModule('module_sanormalizasyon') && (
                      <button
                        onClick={() => {
                          setSelectedProduct('Sanormaliz');
                          setProductMenuOpen(false);
                          navigate('/sanormaliz');
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-700 transition-colors flex items-center gap-3 ${
                          selectedProduct === 'Sanormaliz' ? 'bg-slate-700/50 border-l-4 border-sky-500' : ''
                        }`}
                      >
                        <Languages className="w-5 h-5 text-sky-400" />
                        <div>
                          <div className={`font-semibold ${
                            selectedProduct === 'Sanormaliz' ? 'text-sky-400' : 'text-slate-200'
                          }`}>Sanormaliz</div>
                          <div className="text-xs text-slate-400">{language === 'tr' ? 'Metin Düzeltme' : 'Text Normalization'}</div>
                        </div>
                      </button>
                    )}
                    {canViewModule('module_sarecorder') && (
                      <button
                        onClick={() => {
                          setSelectedProduct('SaRecorder');
                          setProductMenuOpen(false);
                          navigate('/screen-recordings');
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-700 transition-colors flex items-center gap-3 ${
                          selectedProduct === 'SaRecorder' ? 'bg-slate-700/50 border-l-4 border-red-500' : ''
                        }`}
                      >
                        <Monitor className="w-5 h-5 text-red-400" />
                        <div>
                          <div className={`font-semibold ${
                            selectedProduct === 'SaRecorder' ? 'text-red-400' : 'text-slate-200'
                          }`}>SaRecorder</div>
                          <div className="text-xs text-slate-400">{language === 'tr' ? 'Ekran Kaydi' : 'Screen Recording'}</div>
                        </div>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white transition-colors ml-2"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* User Profile Card */}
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
                  <div className="text-[10px] font-bold px-1.5 py-0.5 rounded inline-block bg-slate-700 text-slate-300 border border-slate-600">
                    {userProfile?.role === 'superadmin' ? 'Super Admin' : userProfile?.role === 'admin' ? 'Admin' : (language === 'tr' ? 'Kullanıcı' : 'User')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Language Selector */}
          <div className="mt-2 relative">
            <button
              onClick={() => setLangOpen(!langOpen)}
              className="flex items-center space-x-2 w-full px-3 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 transition-all border border-slate-700/50"
            >
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs font-medium text-slate-200 flex-1 text-left">
                {language === 'tr' ? 'Türkçe' : 'English'}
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
                    <span className="text-lg">🇹🇷</span>
                    <span>Türkçe</span>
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
                    <span className="text-lg">🇬🇧</span>
                    <span>English</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 overflow-y-auto overflow-x-hidden min-h-0" style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 transparent' }}>
          <div className="space-y-4">
            {menuSections.map((section, sectionIndex) => {
              const isOpen = openSections[sectionIndex] !== false;
              return (
                <div key={sectionIndex} className="pb-2 border-b border-slate-700/30 last:border-b-0">
                  {section.title && (
                    <button
                      onClick={() => toggleSection(sectionIndex)}
                      className="flex items-center justify-between w-full px-3 py-2.5 mb-2 rounded-xl hover:bg-slate-800/50 transition-all group"
                    >
                      <div className="flex items-center space-x-2.5">
                        {section.icon && (
                          <section.icon className="w-4 h-4 text-blue-400 transition-transform group-hover:scale-110" />
                        )}
                        <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                          {section.title}
                        </h3>
                      </div>
                      <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`} />
                    </button>
                  )}
                  <div className={`space-y-1 overflow-hidden transition-all duration-200 ${
                    isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'
                  }`}>
                  {(() => {
                    let lastSubgroup: string | undefined;
                    return section.items.map((item) => {
                      const showSubgroup = item.subgroup && item.subgroup !== lastSubgroup;
                      if (item.subgroup) lastSubgroup = item.subgroup;
                      const subgroupLabel = showSubgroup ? (
                        <div className="px-3 pt-3 pb-1.5" key={`sg-${item.subgroup}`}>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            {item.subgroup}
                          </span>
                        </div>
                      ) : null;
                      if (!item.show || !canViewRoute(item.path)) return subgroupLabel;
                      const Icon = item.icon;
                      const active = isActive(item.path);
                      return (
                        <div key={item.path}>
                          {subgroupLabel}
                          <Link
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
                        </div>
                      );
                    });
                  })()}
                  </div>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Logout Button */}
        <div className="p-3 border-t border-slate-700/50 flex-shrink-0">
          <button
            onClick={signOut}
            className="flex items-center space-x-3 px-3 py-3 rounded-xl w-full text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all group border border-red-500/20 hover:border-red-500/40"
          >
            <LogOut className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
            <span className="text-sm font-medium">{language === 'tr' ? 'Çıkış Yap' : 'Logout'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Menu Button */}
      <button
        onClick={() => setSidebarOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-30 p-2.5 bg-white rounded-xl shadow-lg border border-slate-200 hover:bg-slate-50 transition-colors"
      >
        <Menu className="w-5 h-5 text-slate-700" />
      </button>

      {/* Main Content */}
      <div className="lg:ml-64 flex-1 w-full">
        <main className="p-3 lg:p-4">
          {children}
        </main>
      </div>

      <LiveChat />
    </div>
  );
}
