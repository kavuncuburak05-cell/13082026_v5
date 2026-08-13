import { useNavigate } from 'react-router-dom';
import { Video, Globe, Zap, Users, Award, TrendingUp, DollarSign, Clock, Shield, Sparkles, Play, MonitorPlay, Languages, CircleUser as UserCircle, Wand2, Film, Bot } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

export function SavatarOverview() {
  const navigate = useNavigate();
  const { language } = useLanguage();

  const features = language === 'tr' ? [
    {
      icon: UserCircle,
      title: '240+ Dijital Avatar',
      description: 'Geniş avatar koleksiyonundan seçim yapın veya kendi özel avatarınızı oluşturun',
      color: 'from-blue-600 to-cyan-500'
    },
    {
      icon: Bot,
      title: 'AI Influencer',
      description: 'Kendi yapay zeka destekli influencer\'ınızı yaratın, otonom içerik üretimi ve sosyal medya yönetimi',
      color: 'from-pink-600 to-rose-500'
    },
    {
      icon: Languages,
      title: '140+ Dil Desteği',
      description: 'Çoklu dil desteği ile global kitleye ulaşın, otomatik çeviri ve seslendirme',
      color: 'from-emerald-600 to-teal-500'
    },
    {
      icon: Wand2,
      title: 'AI Script Yazıcı',
      description: 'Yapay zeka destekli içerik oluşturma, otomatik senaryo yazımı ve optimizasyon',
      color: 'from-violet-600 to-purple-500'
    },
    {
      icon: Film,
      title: '4K Video Kalitesi',
      description: 'Profesyonel kalitede video çıktısı, HD\'den 4K\'ya kadar tüm çözünürlükler',
      color: 'from-amber-600 to-orange-500'
    },
    {
      icon: MonitorPlay,
      title: 'Ekran Kaydı',
      description: 'Avatar sunumlarına ekran kaydı ekleyin, ürün demolarını zenginleştirin',
      color: 'from-rose-600 to-pink-500'
    },
    {
      icon: Globe,
      title: 'Video Çevirisi',
      description: 'Mevcut videoları otomatik olarak farklı dillere çevirin ve seslendirin',
      color: 'from-indigo-600 to-blue-500'
    }
  ] : [
    {
      icon: UserCircle,
      title: '240+ Digital Avatars',
      description: 'Choose from extensive avatar library or create your own custom avatar',
      color: 'from-blue-600 to-cyan-500'
    },
    {
      icon: Bot,
      title: 'AI Influencer',
      description: 'Create your own AI-powered influencer with autonomous content creation and social media management',
      color: 'from-pink-600 to-rose-500'
    },
    {
      icon: Languages,
      title: '140+ Language Support',
      description: 'Reach global audiences with multilingual support, automatic translation and voiceover',
      color: 'from-emerald-600 to-teal-500'
    },
    {
      icon: Wand2,
      title: 'AI Script Writer',
      description: 'AI-powered content creation, automatic script writing and optimization',
      color: 'from-violet-600 to-purple-500'
    },
    {
      icon: Film,
      title: '4K Video Quality',
      description: 'Professional-grade video output, all resolutions from HD to 4K',
      color: 'from-amber-600 to-orange-500'
    },
    {
      icon: MonitorPlay,
      title: 'Screen Recording',
      description: 'Add screen recordings to avatar presentations, enrich product demos',
      color: 'from-rose-600 to-pink-500'
    },
    {
      icon: Globe,
      title: 'Video Translation',
      description: 'Automatically translate and voice existing videos into different languages',
      color: 'from-indigo-600 to-blue-500'
    }
  ];

  const useCases = language === 'tr' ? [
    {
      icon: Users,
      title: 'Eğitim ve Gelişim',
      description: 'Çalışan eğitim videoları, onboarding süreçleri, kurumsal eğitim programları'
    },
    {
      icon: TrendingUp,
      title: 'Pazarlama',
      description: 'Ürün tanıtım videoları, sosyal medya içerikleri, marka hikayeleri'
    },
    {
      icon: DollarSign,
      title: 'Satış',
      description: 'Satış sunumları, demo videoları, müşteri referansları, ürün açıklamaları'
    },
    {
      icon: Award,
      title: 'İç İletişim',
      description: 'Şirket duyuruları, CEO mesajları, departman güncellemeleri'
    }
  ] : [
    {
      icon: Users,
      title: 'Training & Development',
      description: 'Employee training videos, onboarding processes, corporate training programs'
    },
    {
      icon: TrendingUp,
      title: 'Marketing',
      description: 'Product promotion videos, social media content, brand stories'
    },
    {
      icon: DollarSign,
      title: 'Sales',
      description: 'Sales presentations, demo videos, customer testimonials, product explanations'
    },
    {
      icon: Award,
      title: 'Internal Communications',
      description: 'Company announcements, CEO messages, department updates'
    }
  ];

  const stats = [
    { value: '240+', label: language === 'tr' ? 'Dijital Avatar' : 'Digital Avatars' },
    { value: '140+', label: language === 'tr' ? 'Dil Desteği' : 'Languages' },
    { value: '15x', label: language === 'tr' ? 'Daha Hızlı' : 'Faster' },
    { value: '%90', label: language === 'tr' ? 'Maliyet Tasarrufu' : 'Cost Savings' }
  ];

  return (
    <div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">

        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="inline-block mb-4">
            <span className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-6 py-2 rounded-full text-sm font-semibold shadow-lg">
              Savatar
            </span>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            <span className="bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-500 bg-clip-text text-transparent">
              {language === 'tr' ? 'Dijital Avatar Video Platformu' : 'Digital Avatar Video Platform'}
            </span>
          </h1>
          <p className="text-xl text-slate-600 max-w-3xl mx-auto mb-8 leading-relaxed">
            {language === 'tr'
              ? 'Video içerik üretimini devrimleştirin. 240+ yapay zeka destekli avatarla 140+ dilde profesyonel videolar oluşturun. Stüdyo maliyetlerinden tasarruf edin, video üretim sürecinizi 15 kat hızlandırın.'
              : 'Revolutionize video content production. Create professional videos in 140+ languages with 240+ AI-powered avatars. Save on studio costs, accelerate your video production process by 15x.'}
          </p>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto mb-8">
            {stats.map((stat, index) => (
              <div key={index} className="bg-white rounded-2xl p-6 shadow-lg border border-slate-200">
                <div className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-blue-500 bg-clip-text text-transparent mb-2">
                  {stat.value}
                </div>
                <div className="text-sm text-slate-600">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => navigate('/pricing?product=savatar')}
              className="group bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-8 py-4 rounded-xl font-semibold hover:shadow-2xl transition-all duration-300 flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5" />
              {language === 'tr' ? 'Hemen Başlayın' : 'Get Started'}
            </button>
            <button
              onClick={() => navigate('/pricing?product=savatar')}
              className="bg-white text-slate-700 px-8 py-4 rounded-xl font-semibold hover:shadow-xl transition-all duration-300 border-2 border-slate-200"
            >
              {language === 'tr' ? 'Fiyatlandırmayı Görün' : 'View Pricing'}
            </button>
          </div>
        </div>

        {/* Key Features */}
        <div className="mb-16">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              {language === 'tr' ? 'Güçlü Özellikler' : 'Powerful Features'}
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              {language === 'tr'
                ? 'Video içerik üretiminde yeni standartlar belirleyin'
                : 'Set new standards in video content production'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={index}
                  className="group bg-white rounded-2xl p-6 shadow-lg hover:shadow-2xl transition-all duration-300 border border-slate-200 hover:border-indigo-200"
                >
                  <div className={`w-12 h-12 bg-gradient-to-br ${feature.color} rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">{feature.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Use Cases */}
        <div className="mb-16">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              {language === 'tr' ? 'Kullanım Alanları' : 'Use Cases'}
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              {language === 'tr'
                ? 'Her sektör için özelleştirilmiş video çözümleri'
                : 'Customized video solutions for every industry'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {useCases.map((useCase, index) => {
              const Icon = useCase.icon;
              return (
                <div
                  key={index}
                  className="bg-gradient-to-br from-white to-slate-50 rounded-2xl p-8 shadow-lg border border-slate-200"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">{useCase.title}</h3>
                      <p className="text-slate-600">{useCase.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Benefits Section */}
        <div className="bg-gradient-to-br from-indigo-600 to-blue-500 rounded-3xl p-12 text-white mb-16">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold mb-6 text-center">
              {language === 'tr' ? 'Neden Savatar?' : 'Why Savatar?'}
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Clock className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">
                  {language === 'tr' ? '15x Daha Hızlı' : '15x Faster'}
                </h3>
                <p className="text-white/90">
                  {language === 'tr'
                    ? 'Geleneksel video üretim süreçlerine göre 15 kat daha hızlı'
                    : '15 times faster than traditional video production processes'}
                </p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <DollarSign className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">
                  {language === 'tr' ? '%90 Tasarruf' : '90% Savings'}
                </h3>
                <p className="text-white/90">
                  {language === 'tr'
                    ? 'Stüdyo, ekipman ve oyuncu maliyetlerinden tasarruf edin'
                    : 'Save on studio, equipment, and talent costs'}
                </p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Shield className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold mb-2">
                  {language === 'tr' ? 'Kurumsal Güvenlik' : 'Enterprise Security'}
                </h3>
                <p className="text-white/90">
                  {language === 'tr'
                    ? 'SOC 2 Type II ve GDPR uyumlu güvenli platform'
                    : 'SOC 2 Type II and GDPR compliant secure platform'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="text-center bg-white rounded-3xl p-12 shadow-xl border border-slate-200">
          <Sparkles className="w-16 h-16 text-indigo-600 mx-auto mb-6" />
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
            {language === 'tr'
              ? 'Video İçerik Üretimine Bugün Başlayın'
              : 'Start Creating Video Content Today'}
          </h2>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-8">
            {language === 'tr'
              ? 'Profesyonel videolar oluşturmak için stüdyoya, oyunculara veya pahalı ekipmana ihtiyacınız yok. Savatar ile dakikalar içinde başlayın.'
              : "You don't need a studio, actors, or expensive equipment to create professional videos. Get started with Savatar in minutes."}
          </p>
          <button
            onClick={() => navigate('/pricing?product=savatar')}
            className="bg-gradient-to-r from-indigo-600 to-blue-500 text-white px-8 py-4 rounded-xl font-semibold hover:shadow-2xl transition-all duration-300 inline-flex items-center gap-2"
          >
            <Play className="w-5 h-5" />
            {language === 'tr' ? 'Ücretsiz Deneyin' : 'Try for Free'}
          </button>
        </div>
      </div>
    </div>
  );
}
