export interface PermissionItem {
  key: string;
  label: string;
}

export interface ScreenPermission {
  key: string;
  label: string;
  route: string;
  permissions: PermissionItem[];
}

export interface ProductModule {
  key: string;
  moduleKey: string;
  label: string;
  description: string;
  color: string;
  screens: ScreenPermission[];
}

export interface SystemPermissionGroup {
  key: string;
  label: string;
  description: string;
  permissions: PermissionItem[];
}

export const PRODUCT_MODULES: ProductModule[] = [
  {
    key: 'sanalyzer',
    moduleKey: 'module_sanalyzer',
    label: 'SAnalyzer',
    description: 'CV ve Veri Analiz Platformu',
    color: 'sky',
    screens: [
      {
        key: 'sanalyzer.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'sanalyzer.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'sanalyzer.dashboard',
        label: 'Genel Goruntum',
        route: '/dashboard',
        permissions: [
          { key: 'sanalyzer.dashboard.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'sanalyzer.start_analysis',
        label: 'Analizi Baslat',
        route: '/start-analysis',
        permissions: [
          { key: 'sanalyzer.start_analysis.view', label: 'Goruntuleyebilir' },
          { key: 'sanalyzer.start_analysis.create', label: 'Analiz Baslatabilir' },
        ],
      },
      {
        key: 'sanalyzer.analysis_results',
        label: 'Data Analiz Sonuclari',
        route: '/analysis-results',
        permissions: [
          { key: 'sanalyzer.analysis_results.view', label: 'Goruntuleyebilir' },
          { key: 'sanalyzer.analysis_results.delete', label: 'Silebilir' },
          { key: 'sanalyzer.analysis_results.export', label: 'Disa Aktarabilir' },
        ],
      },
    ],
  },
  {
    key: 'sai_agent',
    moduleKey: 'module_sai_agent',
    label: 'SAI Agent',
    description: 'AI Asistan ve Gorusme Platformu',
    color: 'emerald',
    screens: [
      {
        key: 'sai_agent.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'sai_agent.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'sai_agent.designer',
        label: 'Asistan Tasarla',
        route: '/agent-designer',
        permissions: [
          { key: 'sai_agent.designer.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.designer.create', label: 'Asistan Olusturabilir' },
          { key: 'sai_agent.designer.edit', label: 'Duzenleyebilir' },
          { key: 'sai_agent.designer.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'sai_agent.voice_library',
        label: 'Ses Kutuphanesi',
        route: '/voice-library',
        permissions: [
          { key: 'sai_agent.voice_library.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'sai_agent.interview_scheduler',
        label: 'Arama Planla',
        route: '/interview-scheduler',
        permissions: [
          { key: 'sai_agent.interview_scheduler.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.interview_scheduler.create', label: 'Arama Planlayabilir' },
        ],
      },
      {
        key: 'sai_agent.appointment_scheduler',
        label: 'Randevu Planla',
        route: '/appointment-scheduler',
        permissions: [
          { key: 'sai_agent.appointment_scheduler.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.appointment_scheduler.create', label: 'Randevu Olusturabilir' },
        ],
      },
      {
        key: 'sai_agent.demos',
        label: 'SAI Demos',
        route: '/sai-demos',
        permissions: [
          { key: 'sai_agent.demos.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'sai_agent.interview_results',
        label: 'AI Mulakat Sonuclari',
        route: '/ai-mulakat-sonuclari',
        permissions: [
          { key: 'sai_agent.interview_results.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.interview_results.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'sai_agent.sai_dashboard',
        label: 'SAI Dashboard',
        route: '/interview-results',
        permissions: [
          { key: 'sai_agent.sai_dashboard.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'sai_agent.sai_analytics',
        label: 'SAI Analytics',
        route: '/sai-analytics',
        permissions: [
          { key: 'sai_agent.sai_analytics.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.sai_analytics.export', label: 'Disa Aktarabilir' },
        ],
      },
      {
        key: 'sai_agent.conversation_logs',
        label: 'Sasistan A (Gorusme Kayitlari)',
        route: '/conversation-logs',
        permissions: [
          { key: 'sai_agent.conversation_logs.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.conversation_logs.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'sai_agent.vapi_reports',
        label: 'Sasistan B (Arama Raporlari)',
        route: '/sai-reports',
        permissions: [
          { key: 'sai_agent.vapi_reports.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.vapi_reports.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'sai_agent.appointment_tracking',
        label: 'Randevu Takip',
        route: '/appointment-tracking',
        permissions: [
          { key: 'sai_agent.appointment_tracking.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.appointment_tracking.edit', label: 'Duzenleyebilir' },
        ],
      },
      {
        key: 'sai_agent.installation_operation',
        label: 'Kurulum Operasyonu',
        route: '/installation-operation',
        permissions: [
          { key: 'sai_agent.installation_operation.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.installation_operation.create', label: 'Kayit Ekleyebilir' },
          { key: 'sai_agent.installation_operation.edit', label: 'Duzenleyebilir' },
          { key: 'sai_agent.installation_operation.delete', label: 'Silebilir' },
          { key: 'sai_agent.installation_operation.manage_queue', label: 'Kuyrugu Yonetebilir' },
        ],
      },
      {
        key: 'sai_agent.survey_call',
        label: 'Anket Arama',
        route: '/survey-call',
        permissions: [
          { key: 'sai_agent.survey_call.view', label: 'Goruntuleyebilir' },
          { key: 'sai_agent.survey_call.create', label: 'Anket Arama Baslatabilir' },
        ],
      },
    ],
  },
  {
    key: 'savatar',
    moduleKey: 'module_savatar',
    label: 'SAvatar',
    description: 'Video Uretim Platformu',
    color: 'rose',
    screens: [
      {
        key: 'savatar.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'savatar.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'savatar.dashboard',
        label: 'Genel Goruntum',
        route: '/savatar/dashboard',
        permissions: [
          { key: 'savatar.dashboard.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'savatar.create_video',
        label: 'Video Olustur',
        route: '/savatar/create',
        permissions: [
          { key: 'savatar.create_video.view', label: 'Goruntuleyebilir' },
          { key: 'savatar.create_video.create', label: 'Video Olusturabilir' },
        ],
      },
      {
        key: 'savatar.videos',
        label: 'Videolarim',
        route: '/savatar/videos',
        permissions: [
          { key: 'savatar.videos.view', label: 'Goruntuleyebilir' },
          { key: 'savatar.videos.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'savatar.projects',
        label: 'Projelerim',
        route: '/savatar/projects',
        permissions: [
          { key: 'savatar.projects.view', label: 'Goruntuleyebilir' },
          { key: 'savatar.projects.create', label: 'Proje Olusturabilir' },
          { key: 'savatar.projects.delete', label: 'Silebilir' },
        ],
      },
    ],
  },
  {
    key: 'saforce',
    moduleKey: 'module_saforce',
    label: 'SAForce',
    description: 'CRM ve Musteri Iliskileri Platformu',
    color: 'amber',
    screens: [
      {
        key: 'saforce.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'saforce.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'saforce.overview',
        label: 'Genel Goruntum',
        route: '/saforce/overview',
        permissions: [
          { key: 'saforce.overview.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'saforce.customers',
        label: 'Musteriler',
        route: '/saforce/customers',
        permissions: [
          { key: 'saforce.customers.view', label: 'Goruntuleyebilir' },
          { key: 'saforce.customers.create', label: 'Musteri Ekleyebilir' },
          { key: 'saforce.customers.edit', label: 'Duzenleyebilir' },
          { key: 'saforce.customers.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'saforce.deals',
        label: 'Firsatlar',
        route: '/saforce/deals',
        permissions: [
          { key: 'saforce.deals.view', label: 'Goruntuleyebilir' },
          { key: 'saforce.deals.create', label: 'Firsat Olusturabilir' },
          { key: 'saforce.deals.edit', label: 'Duzenleyebilir' },
          { key: 'saforce.deals.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'saforce.email_marketing',
        label: 'E-Posta Pazarlama',
        route: '/saforce/email-marketing',
        permissions: [
          { key: 'saforce.email_marketing.view', label: 'Goruntuleyebilir' },
          { key: 'saforce.email_marketing.create', label: 'Kampanya Olusturabilir' },
          { key: 'saforce.email_marketing.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'saforce.activities',
        label: 'Aktiviteler',
        route: '/saforce/activities',
        permissions: [
          { key: 'saforce.activities.view', label: 'Goruntuleyebilir' },
          { key: 'saforce.activities.create', label: 'Aktivite Ekleyebilir' },
        ],
      },
    ],
  },
  {
    key: 'sata_miner',
    moduleKey: 'module_sata_miner',
    label: 'Sata Miner',
    description: 'Veri Madenciligi Platformu',
    color: 'cyan',
    screens: [
      {
        key: 'sata_miner.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'sata_miner.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'sata_miner.overview',
        label: 'Sata Miner',
        route: '/sata-miner',
        permissions: [
          { key: 'sata_miner.overview.view', label: 'Goruntuleyebilir' },
          { key: 'sata_miner.overview.run', label: 'Arama Calistirabilir' },
        ],
      },
      {
        key: 'sata_miner.companies',
        label: 'Firmalar',
        route: '/sata-miner/companies',
        permissions: [
          { key: 'sata_miner.companies.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'sata_miner.results',
        label: 'Analiz Sonuclari',
        route: '/sata-miner/results',
        permissions: [
          { key: 'sata_miner.results.view', label: 'Goruntuleyebilir' },
          { key: 'sata_miner.results.export', label: 'Disa Aktarabilir' },
        ],
      },
    ],
  },
  {
    key: 'saliytcs',
    moduleKey: 'module_saliytcs',
    label: 'Saliytcs',
    description: 'Analitik Platformu',
    color: 'teal',
    screens: [
      {
        key: 'saliytcs.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'saliytcs.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'saliytcs.overview',
        label: 'Saliytcs Dashboard',
        route: '/saliytcs',
        permissions: [
          { key: 'saliytcs.overview.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'saliytcs.results',
        label: 'Analiz Sonuclari',
        route: '/saliytcs/results',
        permissions: [
          { key: 'saliytcs.results.view', label: 'Goruntuleyebilir' },
          { key: 'saliytcs.results.export', label: 'Disa Aktarabilir' },
        ],
      },
    ],
  },
  {
    key: 'roleplay',
    moduleKey: 'module_roleplay',
    label: 'SaiPlay',
    description: 'Eğitim ve Simülasyon Platformu',
    color: 'blue',
    screens: [
      {
        key: 'roleplay.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'roleplay.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'roleplay.overview',
        label: 'Genel Görünüm',
        route: '/roleplay/overview',
        permissions: [
          { key: 'roleplay.overview.view', label: 'Görüntüleyebilir' },
        ],
      },
      {
        key: 'roleplay.scenarios',
        label: 'Senaryolar',
        route: '/roleplay/scenarios',
        permissions: [
          { key: 'roleplay.scenarios.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.scenarios.create', label: 'Senaryo Oluşturabilir' },
          { key: 'roleplay.scenarios.edit', label: 'Düzenleyebilir' },
        ],
      },
      {
        key: 'roleplay.task_assignment',
        label: 'Görev Atama',
        route: '/roleplay/task-assignment',
        permissions: [
          { key: 'roleplay.task_assignment.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.task_assignment.create', label: 'Görev Atayabilir' },
          { key: 'roleplay.task_assignment.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'roleplay.sessions',
        label: 'Oturumlar',
        route: '/roleplay/sessions',
        permissions: [
          { key: 'roleplay.sessions.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.sessions.start', label: 'Oturum Başlatabilir' },
        ],
      },
      {
        key: 'roleplay.marketplace',
        label: 'Senaryo Marketi',
        route: '/roleplay/marketplace',
        permissions: [
          { key: 'roleplay.marketplace.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.marketplace.create', label: 'Şablon Oluşturabilir' },
          { key: 'roleplay.marketplace.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'roleplay.team',
        label: 'Takım Simülasyonları',
        route: '/roleplay/team',
        permissions: [
          { key: 'roleplay.team.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.team.create', label: 'Simülasyon Oluşturabilir' },
        ],
      },
      {
        key: 'roleplay.results',
        label: 'Sonuçlar',
        route: '/roleplay/results',
        permissions: [
          { key: 'roleplay.results.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.results.export', label: 'Dışa Aktarabilir' },
        ],
      },
      {
        key: 'roleplay.playback_comparison',
        label: 'Oturum Karşılaştırma',
        route: '/roleplay/playback-comparison',
        permissions: [
          { key: 'roleplay.playback_comparison.view', label: 'Görüntüleyebilir' },
        ],
      },
      {
        key: 'roleplay.live_coaching',
        label: 'Canlı Koçluk',
        route: '/roleplay/live-coaching',
        permissions: [
          { key: 'roleplay.live_coaching.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.live_coaching.coach', label: 'Koçluk Yapabilir' },
        ],
      },
      {
        key: 'roleplay.analytics',
        label: 'Analitik',
        route: '/roleplay/analytics',
        permissions: [
          { key: 'roleplay.analytics.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.analytics.export', label: 'Dışa Aktarabilir' },
        ],
      },
      {
        key: 'roleplay.leaderboard',
        label: 'Liderlik Tablosu',
        route: '/roleplay/leaderboard',
        permissions: [
          { key: 'roleplay.leaderboard.view', label: 'Görüntüleyebilir' },
        ],
      },
      {
        key: 'roleplay.benchmark',
        label: 'Benchmark',
        route: '/roleplay/benchmark',
        permissions: [
          { key: 'roleplay.benchmark.view', label: 'Görüntüleyebilir' },
        ],
      },
      {
        key: 'roleplay.development',
        label: 'Gelişim Planları',
        route: '/roleplay/development',
        permissions: [
          { key: 'roleplay.development.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.development.create', label: 'Plan Oluşturabilir' },
          { key: 'roleplay.development.edit', label: 'Düzenleyebilir' },
        ],
      },
      {
        key: 'roleplay.certificates',
        label: 'Sertifikalar',
        route: '/roleplay/certificates',
        permissions: [
          { key: 'roleplay.certificates.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.certificates.create', label: 'Sertifika Oluşturabilir' },
        ],
      },
      {
        key: 'roleplay.training_videos',
        label: 'Akademi (Egitim Videolari)',
        route: '/roleplay/training-videos',
        permissions: [
          { key: 'roleplay.training_videos.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.training_videos.create', label: 'İçerik Ekleyebilir' },
          { key: 'roleplay.training_videos.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'roleplay.training_assignment',
        label: 'Egitim Atama',
        route: '/roleplay/training-assignment',
        permissions: [
          { key: 'roleplay.training_assignment.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.training_assignment.create', label: 'Egitim Atayabilir' },
          { key: 'roleplay.training_assignment.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'roleplay.my_training',
        label: 'Egitimlerim',
        route: '/roleplay/my-training',
        permissions: [
          { key: 'roleplay.my_training.view', label: 'Görüntüleyebilir' },
        ],
      },
      {
        key: 'roleplay.quizzes',
        label: 'Sinavlar',
        route: '/roleplay/quizzes',
        permissions: [
          { key: 'roleplay.quizzes.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.quizzes.create', label: 'Sinav Olusturabilir' },
          { key: 'roleplay.quizzes.edit', label: 'Düzenleyebilir' },
          { key: 'roleplay.quizzes.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'roleplay.quiz_assignment',
        label: 'Sinav Atama',
        route: '/roleplay/quiz-assignment',
        permissions: [
          { key: 'roleplay.quiz_assignment.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.quiz_assignment.create', label: 'Sinav Atayabilir' },
          { key: 'roleplay.quiz_assignment.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'roleplay.my_quizzes',
        label: 'Sinavlarim',
        route: '/roleplay/my-quizzes',
        permissions: [
          { key: 'roleplay.my_quizzes.view', label: 'Görüntüleyebilir' },
        ],
      },
      {
        key: 'roleplay.quiz_pool',
        label: 'Soru Havuzu',
        route: '/roleplay/quiz-pool',
        permissions: [
          { key: 'roleplay.quiz_pool.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.quiz_pool.create', label: 'Soru Ekleyebilir' },
          { key: 'roleplay.quiz_pool.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'roleplay.employee_report',
        label: 'Calisan Rapor Karti',
        route: '/roleplay/employee-report',
        permissions: [
          { key: 'roleplay.employee_report.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.employee_report.export', label: 'Dışa Aktarabilir' },
        ],
      },
      {
        key: 'roleplay.badges',
        label: 'Rozetler',
        route: '/roleplay/badges',
        permissions: [
          { key: 'roleplay.badges.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.badges.create', label: 'Rozet Oluşturabilir' },
          { key: 'roleplay.badges.award', label: 'Rozet Verebilir' },
        ],
      },
      {
        key: 'roleplay.adaptive_difficulty',
        label: 'Adaptif Zorluk',
        route: '/roleplay/adaptive-difficulty',
        permissions: [
          { key: 'roleplay.adaptive_difficulty.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.adaptive_difficulty.configure', label: 'Kalibrasyon Yapabilir' },
        ],
      },
      {
        key: 'roleplay.learning_paths',
        label: 'Öğrenme Yolları',
        route: '/roleplay/learning-paths',
        permissions: [
          { key: 'roleplay.learning_paths.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.learning_paths.create', label: 'Yol Oluşturabilir' },
          { key: 'roleplay.learning_paths.assign', label: 'Kullanıcıya Atayabilir' },
        ],
      },
      {
        key: 'roleplay.executive_summary',
        label: 'Yönetici Raporu',
        route: '/roleplay/executive-summary',
        permissions: [
          { key: 'roleplay.executive_summary.view', label: 'Görüntüleyebilir' },
          { key: 'roleplay.executive_summary.export', label: 'Dışa Aktarabilir' },
        ],
      },
    ],
  },
  {
    key: 'sanormaliz',
    moduleKey: 'module_sanormalizasyon',
    label: 'Sanormaliz',
    description: 'Turkce Metin Normalizasyon Platformu',
    color: 'sky',
    screens: [
      {
        key: 'sanormaliz.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'sanormaliz.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'sanormaliz.overview',
        label: 'Genel Bakis',
        route: '/sanormaliz',
        permissions: [
          { key: 'sanormaliz.overview.view', label: 'Goruntuleyebilir' },
        ],
      },
      {
        key: 'sanormaliz.analyze',
        label: 'Analiz',
        route: '/sanormaliz/analyze',
        permissions: [
          { key: 'sanormaliz.analyze.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.analyze.run', label: 'Analiz Baslabilir' },
        ],
      },
      {
        key: 'sanormaliz.results',
        label: 'Sonuclar',
        route: '/sanormaliz/results',
        permissions: [
          { key: 'sanormaliz.results.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.results.export', label: 'Disa Aktarabilir' },
          { key: 'sanormaliz.results.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'sanormaliz.dictionary',
        label: 'Sozluk',
        route: '/sanormaliz/dictionary',
        permissions: [
          { key: 'sanormaliz.dictionary.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.dictionary.manage', label: 'Yonetebilir' },
        ],
      },
      {
        key: 'sanormaliz.rules',
        label: 'Kurallar',
        route: '/sanormaliz/rules',
        permissions: [
          { key: 'sanormaliz.rules.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.rules.manage', label: 'Yonetebilir' },
        ],
      },
      {
        key: 'sanormaliz.batch',
        label: 'Toplu Isleme',
        route: '/sanormaliz/batch',
        permissions: [
          { key: 'sanormaliz.batch.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.batch.run', label: 'Toplu Isleme Baslatabilir' },
        ],
      },
      {
        key: 'sanormaliz.reports',
        label: 'Raporlar',
        route: '/sanormaliz/reports',
        permissions: [
          { key: 'sanormaliz.reports.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.reports.export', label: 'Disa Aktarabilir' },
        ],
      },
      {
        key: 'sanormaliz.team',
        label: 'Takim Isbirligi',
        route: '/sanormaliz/team',
        permissions: [
          { key: 'sanormaliz.team.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.team.manage', label: 'Yonetebilir' },
        ],
      },
      {
        key: 'sanormaliz.industry_packs',
        label: 'Sektor Paketleri',
        route: '/sanormaliz/industry-packs',
        permissions: [
          { key: 'sanormaliz.industry_packs.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.industry_packs.manage', label: 'Yonetebilir' },
        ],
      },
      {
        key: 'sanormaliz.audio',
        label: 'Ses Yukleme',
        route: '/sanormaliz/audio',
        permissions: [
          { key: 'sanormaliz.audio.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.audio.upload', label: 'Ses Yukleyebilir' },
        ],
      },
      {
        key: 'sanormaliz.api',
        label: 'API ve Webhook',
        route: '/sanormaliz/api',
        permissions: [
          { key: 'sanormaliz.api.view', label: 'Goruntuleyebilir' },
          { key: 'sanormaliz.api.manage', label: 'Yonetebilir' },
        ],
      },
    ],
  },
  {
    key: 'sarecorder',
    moduleKey: 'module_sarecorder',
    label: 'SaRecorder',
    description: 'Ekran Kaydi Platformu',
    color: 'red',
    screens: [
      {
        key: 'sarecorder.module',
        label: 'Modul Erisimi',
        route: '',
        permissions: [
          { key: 'sarecorder.module.visible', label: 'Modulu Gorebilir' },
        ],
      },
      {
        key: 'sarecorder.recordings',
        label: 'Ekran Kayitlari',
        route: '/screen-recordings',
        permissions: [
          { key: 'sarecorder.recordings.view', label: 'Goruntuleyebilir' },
          { key: 'sarecorder.recordings.create', label: 'Kayit Baslatabilir' },
          { key: 'sarecorder.recordings.delete_own', label: 'Kendi Kayitlarini Silebilir' },
          { key: 'sarecorder.recordings.delete_all', label: 'Tum Kayitlari Silebilir' },
          { key: 'sarecorder.recordings.download', label: 'Indirebilir' },
        ],
      },
      {
        key: 'sarecorder.library',
        label: 'Kayit Kutuphanesi',
        route: '/sarecorder/library',
        permissions: [
          { key: 'sarecorder.library.view', label: 'Goruntuleyebilir' },
          { key: 'sarecorder.library.evaluate', label: 'Degerlendirme Yapabilir' },
        ],
      },
      {
        key: 'sarecorder.assignments',
        label: 'Gorev Atama',
        route: '/sarecorder/assignments',
        permissions: [
          { key: 'sarecorder.assignments.view', label: 'Goruntuleyebilir' },
          { key: 'sarecorder.assignments.create', label: 'Gorev Atayabilir' },
          { key: 'sarecorder.assignments.delete', label: 'Silebilir' },
        ],
      },
      {
        key: 'sarecorder.criteria',
        label: 'Kalite Kriterleri',
        route: '/sarecorder/criteria',
        permissions: [
          { key: 'sarecorder.criteria.view', label: 'Goruntuleyebilir' },
          { key: 'sarecorder.criteria.manage', label: 'Yonetebilir' },
        ],
      },
    ],
  },
];

export const SYSTEM_PERMISSIONS: SystemPermissionGroup[] = [
  {
    key: 'admin',
    label: 'Admin Panel',
    description: 'Yonetim paneli erisim yetkileri',
    permissions: [
      { key: 'admin.users.view', label: 'Kullanicilari Goruntuleyebilir' },
      { key: 'admin.users.create', label: 'Kullanici Olusturabilir' },
      { key: 'admin.users.edit', label: 'Kullanici Duzenleyebilir' },
      { key: 'admin.users.delete', label: 'Kullanici Silebilir' },
      { key: 'admin.tenants.view', label: 'Tenantlari Goruntuleyebilir' },
      { key: 'admin.tenants.manage', label: 'Tenantlari Yonetebilir' },
      { key: 'admin.roles.view', label: 'Rolleri Goruntuleyebilir' },
      { key: 'admin.roles.manage', label: 'Rolleri Yonetebilir' },
      { key: 'admin.pricing.view', label: 'Fiyatlandirmayi Goruntuleyebilir' },
      { key: 'admin.pricing.manage', label: 'Fiyatlandirmayi Yonetebilir' },
    ],
  },
  {
    key: 'settings',
    label: 'Genel Ayarlar',
    description: 'Profil ve API anahtar yetkileri',
    permissions: [
      { key: 'settings.profile.view', label: 'Profili Goruntuleyebilir' },
      { key: 'settings.profile.edit', label: 'Profili Duzenleyebilir' },
      { key: 'settings.api_keys.view', label: 'API Anahtarlarini Goruntuleyebilir' },
      { key: 'settings.api_keys.manage', label: 'API Anahtarlarini Yonetebilir' },
      { key: 'settings.financial.view', label: 'Lisans Bilgilerini Goruntuleyebilir' },
    ],
  },
];

export function getAllPermissionKeys(): string[] {
  const keys: string[] = [];
  for (const product of PRODUCT_MODULES) {
    for (const screen of product.screens) {
      for (const perm of screen.permissions) {
        keys.push(perm.key);
      }
    }
  }
  for (const group of SYSTEM_PERMISSIONS) {
    for (const perm of group.permissions) {
      keys.push(perm.key);
    }
  }
  return keys;
}

export const MODULE_VISIBILITY_MAP: Record<string, string> = {
  module_sanalyzer: 'sanalyzer.module.visible',
  module_sai_agent: 'sai_agent.module.visible',
  module_savatar: 'savatar.module.visible',
  module_saforce: 'saforce.module.visible',
  module_sata_miner: 'sata_miner.module.visible',
  module_saliytcs: 'saliytcs.module.visible',
  module_roleplay: 'roleplay.module.visible',
  module_sanormalizasyon: 'sanormaliz.module.visible',
  module_sarecorder: 'sarecorder.module.visible',
};

export function getProductColor(color: string) {
  const colors: Record<string, { bg: string; text: string; border: string; light: string; gradient: string }> = {
    sky: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200', light: 'bg-sky-50', gradient: 'from-sky-500 to-sky-600' },
    emerald: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200', light: 'bg-emerald-50', gradient: 'from-emerald-500 to-emerald-600' },
    rose: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200', light: 'bg-rose-50', gradient: 'from-rose-500 to-rose-600' },
    amber: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200', light: 'bg-amber-50', gradient: 'from-amber-500 to-amber-600' },
    cyan: { bg: 'bg-cyan-100', text: 'text-cyan-700', border: 'border-cyan-200', light: 'bg-cyan-50', gradient: 'from-cyan-500 to-cyan-600' },
    teal: { bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-200', light: 'bg-teal-50', gradient: 'from-teal-500 to-teal-600' },
    blue: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', light: 'bg-blue-50', gradient: 'from-blue-500 to-blue-600' },
    red: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', light: 'bg-red-50', gradient: 'from-red-500 to-red-600' },
  };
  return colors[color] || colors.sky;
}
