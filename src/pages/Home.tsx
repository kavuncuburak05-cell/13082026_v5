import { useNavigate } from 'react-router-dom';
import { ArrowRight, Upload, CheckCircle, Zap, Shield, TrendingUp, FileText, ChevronLeft, ChevronRight, Mail } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

export function Home() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const t = translations[language];
  const { user, userProfile } = useAuth();
  const [currentProduct, setCurrentProduct] = useState(0);

  const products = [
    {
      name: 'Sanalyzer',
      subtitle: language === 'tr' ? 'Yapay Zeka Destekli Yetenek Analizi' : 'AI-Powered Talent Analytics',
      description: language === 'tr'
        ? 'Kurumsal insan kaynakları süreçlerinizi dönüştürün. Gelişmiş yapay zeka algoritmaları ile CV\'leri anlık analiz edin, yetenek havuzunuzu optimize edin ve en uygun adayları %95 doğrulukla belirleyin. Stratejik işe alım kararlarınızı veriye dayalı olarak alın.'
        : 'Transform your enterprise HR processes. Analyze CVs instantly with advanced AI algorithms, optimize your talent pool, and identify the most suitable candidates with 95% accuracy. Make strategic hiring decisions based on data.',
      stats: [
        { value: '850+', label: language === 'tr' ? 'Kurumsal Müşteri' : 'Enterprise Clients' },
        { value: '15K+', label: language === 'tr' ? 'Başarılı Atama' : 'Successful Placements' },
        { value: '%98', label: language === 'tr' ? 'Doğruluk Oranı' : 'Accuracy Rate' }
      ],
      color: 'from-sky-500 via-blue-500 to-cyan-400',
      accentColor: 'sky',
      route: '/pricing?product=cv-analyzer'
    },
    {
      name: 'Sata Miner',
      subtitle: language === 'tr' ? 'Kurumsal Veri Madenciliği Platformu' : 'Enterprise Data Mining Platform',
      description: language === 'tr'
        ? 'Big Data\'nın gücünü işletmenize taşıyın. Milyonlarca veri noktasını gerçek zamanlı analiz edin, gizli kalıpları keşfedin ve tahmine dayalı iş zekası ile rekabette öne geçin. Endüstri lideri %99.7 doğruluk oranı ile stratejik kararlarınızı güçlendirin.'
        : 'Bring the power of Big Data to your business. Analyze millions of data points in real-time, discover hidden patterns, and gain competitive advantage with predictive business intelligence. Strengthen your strategic decisions with industry-leading 99.7% accuracy.',
      stats: [
        { value: '2.5M+', label: language === 'tr' ? 'Veri İşleme/Gün' : 'Data Points/Day' },
        { value: '%99.7', label: language === 'tr' ? 'Doğruluk' : 'Accuracy' },
        { value: '<50ms', label: language === 'tr' ? 'Yanıt Süresi' : 'Response Time' }
      ],
      color: 'from-emerald-500 via-green-500 to-teal-400',
      accentColor: 'emerald',
      route: '/pricing?product=data-miner'
    },
    {
      name: 'SAI Agent',
      subtitle: language === 'tr' ? 'Sesli Yapay Zeka Asistan Platformu' : 'Voice AI Assistant Platform',
      description: language === 'tr'
        ? 'Müşteri deneyimini yeni seviyeye taşıyın. Doğal dil işleme ve gerçek zamanlı konuşma yetenekleri ile 7/24 kesintisiz müşteri hizmeti sunun. Çok kanallı entegrasyon, gelişmiş analitik ve özelleştirilebilir senaryolar ile operasyonel verimliliği %85 artırın.'
        : 'Elevate customer experience to the next level. Provide 24/7 uninterrupted customer service with natural language processing and real-time conversation capabilities. Increase operational efficiency by 85% with multi-channel integration, advanced analytics, and customizable scenarios.',
      stats: [
        { value: '100K+', label: language === 'tr' ? 'Aylık Görüşme' : 'Monthly Calls' },
        { value: '%92', label: language === 'tr' ? 'Çözüm Oranı' : 'Resolution Rate' },
        { value: '35+', label: language === 'tr' ? 'Dil' : 'Languages' }
      ],
      color: 'from-amber-500 via-orange-500 to-yellow-400',
      accentColor: 'amber',
      route: '/sai-agent'
    },
    {
      name: 'Savatar',
      subtitle: language === 'tr' ? 'Dijital Avatar Video Platformu' : 'Digital Avatar Video Platform',
      description: language === 'tr'
        ? 'Video içerik üretimini devrimleştirin. 240+ yapay zeka destekli avatarla 140+ dilde profesyonel videolar oluşturun. Eğitim, pazarlama, satış ve iç iletişim için hiper-gerçekçi dijital sunucular ile marka kimliğinizi güçlendirin. Stüdyo maliyetlerinden tasarruf edin, video üretim sürecinizi 15 kat hızlandırın.'
        : 'Revolutionize video content production. Create professional videos in 140+ languages with 240+ AI-powered avatars. Strengthen your brand identity with hyper-realistic digital presenters for training, marketing, sales, and internal communications. Save on studio costs, accelerate your video production process by 15x.',
      stats: [
        { value: '240+', label: language === 'tr' ? 'Dijital Avatar' : 'Digital Avatars' },
        { value: '140+', label: language === 'tr' ? 'Dil Desteği' : 'Languages' },
        { value: '15x', label: language === 'tr' ? 'Daha Hızlı' : 'Faster' }
      ],
      color: 'from-rose-500 via-pink-500 to-red-400',
      accentColor: 'rose',
      route: '/pricing?product=savatar'
    },
    {
      name: 'Saliytcs',
      subtitle: language === 'tr' ? 'Gerçek Zamanlı İş Zekası Platformu' : 'Real-Time Business Intelligence Platform',
      description: language === 'tr'
        ? 'Verilerinizi stratejik avantaja dönüştürün. Gelişmiş görselleştirme araçları, tahmine dayalı modelleme ve yapay zeka destekli öngörüler ile işletme performansınızı optimize edin. Tek bir kontrol panelinden tüm KPI\'larınızı izleyin, trendleri yakalayın ve proaktif kararlar alın.'
        : 'Transform your data into strategic advantage. Optimize business performance with advanced visualization tools, predictive modeling, and AI-powered insights. Monitor all your KPIs from a single control panel, capture trends, and make proactive decisions.',
      stats: [
        { value: '500+', label: language === 'tr' ? 'Metrik Takibi' : 'Tracked Metrics' },
        { value: '%95', label: language === 'tr' ? 'Tahmin Başarısı' : 'Prediction Success' },
        { value: 'Real-time', label: language === 'tr' ? 'Canlı Veri' : 'Live Data' }
      ],
      color: 'from-teal-500 via-cyan-500 to-blue-400',
      accentColor: 'teal',
      route: '/saliytcs'
    },
    {
      name: 'SaiPlay',
      subtitle: language === 'tr' ? 'Yapay Zeka Destekli Simülasyon Platformu' : 'AI-Powered Simulation Platform',
      description: language === 'tr'
        ? 'Ekibinizin performansını gerçekçi yapay zeka simülasyonlarıyla geliştirin. Satış, müşteri hizmetleri, mülakat ve koçluk senaryolarında çalışanlarınızı eğitin. Kişiselleştirilmiş geri bildirim, detaylı analitik ve sertifika sistemi ile yetkinlik gelişimini ölçümlenebilir hale getirin.'
        : 'Elevate your team\'s performance with realistic AI simulations. Train your employees in sales, customer service, interview, and coaching scenarios. Make competency development measurable with personalized feedback, detailed analytics, and certification system.',
      stats: [
        { value: '50+', label: language === 'tr' ? 'Senaryo Şablonu' : 'Scenario Templates' },
        { value: '%89', label: language === 'tr' ? 'Performans Artışı' : 'Performance Boost' },
        { value: '10+', label: language === 'tr' ? 'Kategori' : 'Categories' }
      ],
      color: 'from-rose-500 via-pink-500 to-orange-400',
      accentColor: 'rose',
      route: '/pricing?product=saiplay'
    }
  ];

  useEffect(() => {
    const cleanup = () => {
      const botButton = document.querySelector('flowise-chatbot');
      if (botButton) {
        botButton.remove();
      }

      const fullChatbots = document.querySelectorAll('flowise-fullchatbot');
      fullChatbots.forEach(bot => {
        if (!bot.closest('.border-slate-300')) {
          bot.remove();
        }
      });

      const standalone = document.querySelectorAll('[id^="flowise"]');
      standalone.forEach(el => {
        if (!el.closest('.border-slate-300')) {
          el.remove();
        }
      });
    };

    cleanup();

    const interval = setInterval(cleanup, 1000);

    return () => {
      clearInterval(interval);
      cleanup();
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentProduct((prev) => (prev + 1) % products.length);
    }, 10000);

    return () => clearInterval(interval);
  }, [products.length]);

  const nextProduct = () => {
    setCurrentProduct((prev) => (prev + 1) % products.length);
  };

  const prevProduct = () => {
    setCurrentProduct((prev) => (prev - 1 + products.length) % products.length);
  };

  const currentProductData = products[currentProduct];

  return (
    <div className="bg-slate-950">
      <section className="relative min-h-[90vh] flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <div
            className="absolute inset-0 bg-cover bg-center transition-all duration-1000"
            style={{
              backgroundImage: 'url(/4k-Abstract-Futuristic-Green-Layers-AI-Generated-4K-Wallpaper.jpg)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              filter:
                currentProduct === 0 ? 'hue-rotate(200deg) saturate(1.6) brightness(0.4)' :
                currentProduct === 1 ? 'hue-rotate(0deg) saturate(1.4) brightness(0.4)' :
                currentProduct === 2 ? 'hue-rotate(310deg) saturate(1.3) brightness(0.4)' :
                currentProduct === 3 ? 'hue-rotate(330deg) saturate(1.5) brightness(0.4)' :
                currentProduct === 4 ? 'hue-rotate(170deg) saturate(1.6) brightness(0.4)' :
                'hue-rotate(340deg) saturate(1.5) brightness(0.4)'
            }}
          ></div>

          <div className="absolute inset-0 bg-grid opacity-30"></div>

          <div className={`absolute inset-0 bg-gradient-to-br ${currentProductData.color} opacity-10 mix-blend-screen transition-all duration-1000`}></div>

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-slate-950/80"></div>

          <div className="absolute inset-0 opacity-20">
            <div className="absolute top-1/4 left-1/3 w-3 h-3 bg-sky-400 rounded-full blur-sm animate-float"></div>
            <div className="absolute top-1/2 left-1/2 w-4 h-4 bg-cyan-400 rounded-full blur-md animate-float-delayed"></div>
            <div className="absolute top-2/3 left-2/3 w-2 h-2 bg-teal-400 rounded-full blur-sm animate-float" style={{ animationDelay: '1s' }}></div>
            <div className="absolute top-1/3 left-2/3 w-2 h-2 bg-sky-300 rounded-full blur-md animate-float-delayed" style={{ animationDelay: '1.5s' }}></div>
            <div className="absolute top-3/4 left-1/4 w-3 h-3 bg-cyan-300 rounded-full blur-sm animate-float" style={{ animationDelay: '2s' }}></div>
          </div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-center mb-8">
              <span className="glass inline-flex items-center gap-2.5 px-5 py-2 rounded-full text-sm font-medium text-slate-200 transition-all duration-700">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
                {currentProductData.subtitle}
              </span>
            </div>

            <div className="text-center mb-10 transition-all duration-700">
              <h1 className="text-6xl md:text-8xl font-black tracking-tight mb-6">
                <span className={`bg-gradient-to-r ${currentProductData.color} bg-clip-text text-transparent transition-all duration-700`}>
                  {currentProductData.name}
                </span>
              </h1>

              <p className="text-lg md:text-xl text-slate-400 leading-relaxed max-w-3xl mx-auto font-light transition-all duration-700">
                {currentProductData.description}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
              <button
                onClick={() => navigate(currentProductData.route)}
                className={`group relative px-8 py-4 bg-gradient-to-r ${currentProductData.color} text-white rounded-2xl font-semibold text-base shadow-lg hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 flex items-center justify-center space-x-3 overflow-hidden`}
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></span>
                <span className="relative">{language === 'tr' ? 'Hemen Başlayın' : 'Get Started Now'}</span>
                <ArrowRight className="relative w-5 h-5 group-hover:translate-x-1 transition-transform duration-300" />
              </button>
              <button
                onClick={() => navigate(currentProductData.route)}
                className="px-8 py-4 glass text-slate-200 rounded-2xl font-semibold text-base hover:bg-white/10 transition-all duration-300"
              >
                {language === 'tr' ? 'Detaylı Bilgi' : 'Learn More'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 md:gap-8 max-w-3xl mx-auto transition-all duration-700">
              {currentProductData.stats.map((stat, index) => (
                <div key={index} className="glass rounded-2xl p-5 md:p-6 text-center group hover:bg-white/10 transition-all duration-300">
                  <div className={`text-3xl md:text-4xl font-black bg-gradient-to-r ${currentProductData.color} bg-clip-text text-transparent mb-1.5`}>
                    {stat.value}
                  </div>
                  <div className="text-xs md:text-sm text-slate-400 font-medium uppercase tracking-wider">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={prevProduct}
            className="absolute left-4 top-1/2 -translate-y-1/2 glass hover:bg-white/10 p-3 rounded-xl transition-all duration-300 group"
            aria-label="Previous product"
          >
            <ChevronLeft className="w-6 h-6 text-slate-300 group-hover:-translate-x-0.5 transition-transform duration-300" />
          </button>
          <button
            onClick={nextProduct}
            className="absolute right-4 top-1/2 -translate-y-1/2 glass hover:bg-white/10 p-3 rounded-xl transition-all duration-300 group"
            aria-label="Next product"
          >
            <ChevronRight className="w-6 h-6 text-slate-300 group-hover:translate-x-0.5 transition-transform duration-300" />
          </button>

          <div className="flex justify-center items-center space-x-3 mt-12">
            {products.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentProduct(index)}
                className="group relative"
                aria-label={`Go to product ${index + 1}`}
              >
                <div className={`transition-all duration-500 rounded-full ${
                  index === currentProduct
                    ? 'w-10 h-2.5 bg-gradient-to-r ' + currentProductData.color
                    : 'w-2.5 h-2.5 bg-slate-600 hover:bg-slate-400'
                }`}></div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="relative bg-slate-950 py-24 overflow-hidden">
        <div className="absolute inset-0 bg-dot-pattern opacity-30"></div>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-sky-500/5 rounded-full blur-3xl"></div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest text-sky-400 bg-sky-400/10 border border-sky-400/20 mb-4">
              {language === 'tr' ? 'Özellikler' : 'Features'}
            </span>
            <h2 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-tight">
              {t.home.features.title}
            </h2>
            <p className="text-lg text-slate-400 max-w-2xl mx-auto font-light">
              {t.home.features.subtitle}
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            <div className="group glass rounded-2xl p-8 hover:bg-white/[0.08] transition-all duration-500 hover:-translate-y-1">
              <div className="w-14 h-14 bg-gradient-to-br from-sky-500 to-cyan-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:shadow-glow-sm transition-all duration-500">
                <Zap className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3 group-hover:text-sky-400 transition-colors duration-300">{t.home.features.ai.title}</h3>
              <p className="text-slate-400 leading-relaxed text-sm">
                {t.home.features.ai.description}
              </p>
            </div>

            <div className="group glass rounded-2xl p-8 hover:bg-white/[0.08] transition-all duration-500 hover:-translate-y-1">
              <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:shadow-glow-sm transition-all duration-500">
                <TrendingUp className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3 group-hover:text-emerald-400 transition-colors duration-300">{t.home.features.fast.title}</h3>
              <p className="text-slate-400 leading-relaxed text-sm">
                {t.home.features.fast.description}
              </p>
            </div>

            <div className="group glass rounded-2xl p-8 hover:bg-white/[0.08] transition-all duration-500 hover:-translate-y-1">
              <div className="w-14 h-14 bg-gradient-to-br from-amber-500 to-orange-400 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:shadow-glow-sm transition-all duration-500">
                <CheckCircle className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3 group-hover:text-amber-400 transition-colors duration-300">{t.home.features.analytics.title}</h3>
              <p className="text-slate-400 leading-relaxed text-sm">
                {t.home.features.analytics.description}
              </p>
            </div>
          </div>
        </div>
      </section>

      <a
        href="mailto:info@sainovasyon.com"
        className="fixed bottom-20 right-6 z-50 group"
        title={language === 'tr' ? 'Bize Yazın' : 'Contact Us'}
      >
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 animate-ping opacity-50"></div>
          <div className="relative flex items-center gap-3 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white px-6 py-4 rounded-full shadow-lg shadow-sky-500/25 transition-all duration-300 group-hover:scale-105">
            <Mail className="w-5 h-5" />
            <span className="font-semibold whitespace-nowrap text-sm">
              {language === 'tr' ? 'Bize Yazın' : 'Contact Us'}
            </span>
          </div>
          <div className="absolute bottom-full right-0 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
            <div className="glass-dark text-white text-sm px-3 py-2 rounded-lg shadow-xl whitespace-nowrap">
              info@sainovasyon.com
              <div className="absolute top-full right-6 w-0 h-0 border-l-8 border-r-8 border-t-8 border-transparent border-t-slate-800"></div>
            </div>
          </div>
        </div>
      </a>
    </div>
  );
}
