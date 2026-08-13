import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Zap, Star, Crown, Shield } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface PricingPlan {
  id: string;
  product_id: string;
  plan_name: string;
  monthly_price: string;
  annual_price: string;
}

export function Pricing() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const t = translations[language];
  const [searchParams] = useSearchParams();
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [selectedProduct, setSelectedProduct] = useState<string>('cv-analyzer');
  const [dbPricing, setDbPricing] = useState<PricingPlan[]>([]);

  useEffect(() => {
    const productFromUrl = searchParams.get('product');
    if (productFromUrl) {
      setSelectedProduct(productFromUrl);
    }
  }, [searchParams]);

  useEffect(() => {
    const fetchPricing = async () => {
      const { data } = await supabase
        .from('pricing_plans')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');
      if (data) setDbPricing(data);
    };
    fetchPricing();
  }, []);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactForm, setContactForm] = useState({
    fullName: '',
    email: '',
    company: '',
    message: '',
  });
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactError, setContactError] = useState('');

  const handleSelectPlan = (planName: string, userCount?: number) => {
    const params = new URLSearchParams({
      plan: planName.toLowerCase(),
      product: selectedProduct,
    });
    if (userCount) {
      params.append('users', userCount.toString());
    }
    navigate(`/signup?${params.toString()}`);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactLoading(true);
    setContactError('');

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-contact-email`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(contactForm),
      });

      if (!response.ok) {
        throw new Error('Failed to send message');
      }

      setContactSuccess(true);
      setContactForm({ fullName: '', email: '', company: '', message: '' });
      setTimeout(() => {
        setShowContactModal(false);
        setContactSuccess(false);
      }, 3000);
    } catch (error) {
      setContactError(language === 'tr' ? 'Mesaj gönderilemedi. Lütfen tekrar deneyin.' : 'Failed to send message. Please try again.');
    } finally {
      setContactLoading(false);
    }
  };
  const getFeatures = (planType: 'free' | 'basic' | 'plus' | 'enterprise', product: string) => {
    const isCVAnalyzer = product === 'cv-analyzer';
    const isSAIAgent = product === 'interview-scheduler';
    const isSaliytcs = product === 'saliytcs';
    const isSavatar = product === 'savatar';
    const isSaiPlay = product === 'saiplay';

    if (language === 'tr') {
      if (isSaiPlay) {
        const features = {
          free: [
            'Ayda 5 simülasyon oturumu',
            '1 Kullanıcı',
            '3 hazır senaryo şablonu',
            'Temel performans raporu',
            'Metin tabanlı simülasyon',
            'E-posta desteği',
          ],
          basic: [
            'Ayda 100 simülasyon oturumu',
            '1-5 Kullanıcı',
            '20+ senaryo şablonu',
            'Sesli ve yazılı simülasyon',
            'Detaylı performans analizi',
            'Görev atama sistemi',
            'Liderlik tablosu',
            'Temel sertifika sistemi',
            'Öncelikli destek',
          ],
          plus: [
            'Ayda 500 simülasyon oturumu',
            '5-15 Kullanıcı',
            '50+ senaryo şablonu',
            'Özel senaryo oluşturma',
            'Takım simülasyonları',
            'Gelişmiş analitik ve benchmark',
            'Kişiselleştirilmiş gelişim planları',
            'Gelişmiş sertifika sistemi',
            'Senaryo Marketi erişimi',
            'API erişimi',
            '7/24 öncelikli destek',
            'Oturum kayıt ve tekrar izleme',
          ],
          enterprise: [
            'Sınırsız simülasyon oturumu',
            '15+ Kullanıcı',
            'Sınırsız özel senaryo',
            'On-premise kurulum seçeneği',
            'Özel SLA',
            'Özel AI modelleri',
            'Tam sistem entegrasyonu',
            'Gelişmiş güvenlik',
            'Özel eğitim ve onboarding',
            'Hesap yöneticisi',
            '7/24 premium destek',
            'White-label çözümler',
            'Özel fiyatlandırma',
          ],
        };
        return features[planType];
      } else if (isCVAnalyzer) {
        const features = {
          free: [
            'Ayda 5 CV analizi',
            '1 Kullanıcı',
            'Temel yapay zeka içgörüleri',
            'Standart işleme hızı',
            'E-posta desteği',
            'PDF\'e dışa aktarma',
          ],
          basic: [
            'Ayda 100 CV analizi',
            '1-5 Kullanıcı',
            'Gelişmiş yapay zeka içgörüleri',
            'Öncelikli işleme',
            'ATS optimizasyonu',
            'Anahtar kelime analizi',
            'Sektör kıyaslaması',
            'Öncelikli e-posta desteği',
            'Çoklu formata dışa aktarma',
          ],
          plus: [
            'Ayda 1500 CV analizi',
            '5-15 Kullanıcı',
            'Premium yapay zeka içgörüleri',
            'Anında işleme',
            'Gelişmiş ATS optimizasyonu',
            'Derin anahtar kelime analizi',
            'Sektör kıyaslaması',
            'Yetenek açığı analizi',
            'Kariyer yolu önerileri',
            '7/24 öncelikli destek',
            'Özel entegrasyonlar',
            'API erişimi',
            'White-label raporlar',
          ],
          enterprise: [
            'Ayda 3000 CV analizi',
            '15+ Kullanıcı',
            'Kurumsal yapay zeka çözümleri',
            'Özel SLA',
            'Özel veri modelleri',
            'Gelişmiş güvenlik ve uyumluluk',
            'Özel entegrasyonlar',
            'Özel eğitim ve onboarding',
            'Hesap yöneticisi',
            '7/24 premium destek',
            'API ve webhook erişimi',
            'White-label çözümler',
            'Özel fiyatlandırma',
          ],
        };
        return features[planType];
      } else if (isSAIAgent) {
        const features = {
          free: [
            'Ayda 10 dakika',
            '1 Sanal Asistan',
            'Temel doğal dil işleme',
            'Standart ses kalitesi',
            'E-posta desteği',
            'Temel raporlama',
          ],
          basic: [
            'Ayda 1500 dakika',
            '3 Sanal Asistan',
            'Gelişmiş NLP yetenekleri',
            'Çok dilli destek (10 dil)',
            'Telefon entegrasyonu',
            'WhatsApp ve web chat',
            'Temel analitics',
            'Öncelikli destek',
            'CSV raporlama',
          ],
          plus: [
            'Ayda 6000 dakika',
            '10 Sanal Asistan',
            'Premium NLP ve AI',
            'Çok dilli destek (50+ dil)',
            'Çok kanallı entegrasyon',
            'CRM entegrasyonu',
            'Gelişmiş analytics',
            'Duygu analizi',
            'Özel ses profilleri',
            'API erişimi',
            '7/24 öncelikli destek',
            'Özel eğitim',
          ],
          enterprise: [
            'Sınırsız sesli görüşme',
            'Sınırsız Sanal Asistan',
            'On-premise kurulum',
            'Özel SLA',
            'Özel AI modelleri',
            'Tam sistem entegrasyonu',
            'Gelişmiş güvenlik',
            'Özel eğitim ve onboarding',
            'Hesap yöneticisi',
            '7/24 premium destek',
            'White-label çözümler',
            'Özel fiyatlandırma',
          ],
        };
        return features[planType];
      } else if (isSaliytcs) {
        const features = {
          free: [
            'Ayda 50 saat konuşma analizi',
            '1 Kullanıcı',
            'Temel duygu analizi',
            'Standart raporlama',
            'E-posta desteği',
            'PDF dışa aktarma',
          ],
          basic: [
            'Ayda 500 saat konuşma analizi',
            '1-5 Kullanıcı',
            'Gelişmiş duygu analizi',
            'Anahtar kelime tespiti',
            'Trend analizi',
            'Sosyal medya izleme',
            'Dashboard ve grafikler',
            'Excel raporlama',
            'Öncelikli destek',
          ],
          plus: [
            'Ayda 2000 saat analiz',
            '5-15 Kullanıcı',
            'Premium AI analizi',
            'Çok kanallı analiz',
            'Öngörücü analitik',
            'Gerçek zamanlı izleme',
            'Özel dashboard\'lar',
            'API erişimi',
            'Uyumluluk raporları',
            'Otomatik uyarılar',
            '7/24 öncelikli destek',
            'Özel entegrasyonlar',
          ],
          enterprise: [
            'Sınırsız analiz',
            '15+ Kullanıcı',
            'Kurumsal AI çözümleri',
            'Özel SLA',
            'Özel analiz modelleri',
            'Gelişmiş güvenlik',
            'Çok lokasyon desteği',
            'Özel eğitim',
            'Hesap yöneticisi',
            '7/24 premium destek',
            'White-label çözümler',
            'Özel fiyatlandırma',
          ],
        };
        return features[planType];
      } else if (isSavatar) {
        const features = {
          free: [
            'Ayda 10 video oluşturma',
            '1 Kullanıcı',
            '5 hazır avatar',
            '10+ dil desteği',
            'Temel video düzenleme',
            'HD kalite (720p)',
            'E-posta desteği',
          ],
          basic: [
            'Ayda 100 video oluşturma',
            '1-5 Kullanıcı',
            '50+ hazır avatar',
            '50+ dil desteği',
            'Gelişmiş video düzenleme',
            'Full HD kalite (1080p)',
            'Marka kiti entegrasyonu',
            'Ekran kaydı',
            'Ses klonlama',
            'AI Influencer oluşturma',
            'Öncelikli destek',
          ],
          plus: [
            'Ayda 500 video oluşturma',
            '5-15 Kullanıcı',
            '240+ hazır avatar',
            '140+ dil desteği',
            'Özel avatar oluşturma',
            '4K kalite',
            'AI script yazıcı',
            'Çok dilli oynatıcı',
            'Video çevirisi',
            'Gelişmiş AI Influencer',
            'Sosyal medya entegrasyonu',
            'API erişimi',
            'Gelişmiş analitik',
            '7/24 öncelikli destek',
            'White-label çözümler',
          ],
          enterprise: [
            'Sınırsız video oluşturma',
            '15+ Kullanıcı',
            'Sınırsız özel avatar',
            'Tüm diller',
            'Premium AI Influencer',
            'Özel kişilik profilleri',
            'Otonom içerik üretimi',
            'Çok platformlu yayın',
            'On-premise kurulum seçeneği',
            'Özel SLA',
            'Canlı iş birliği',
            'Versiyon kontrolü',
            'SSO entegrasyonu',
            'Özel eğitim',
            'Hesap yöneticisi',
            '7/24 premium destek',
            'Özel fiyatlandırma',
          ],
        };
        return features[planType];
      } else {
        const features = {
          free: [
            'Ayda 100 veri kaydı madenciliği',
            '1 Kullanıcı',
            'Temel veri çıkarma',
            'Standart işleme hızı',
            'CSV dışa aktarma',
            'E-posta desteği',
          ],
          basic: [
            'Ayda 2000 veri kaydı madenciliği',
            '1-5 Kullanıcı',
            'Gelişmiş veri çıkarma',
            'Çoklu kaynak desteği',
            'Otomatik veri temizleme',
            'Excel ve JSON dışa aktarma',
            'API erişimi',
            'Zamanlanmış veri toplama',
            'Öncelikli destek',
          ],
          plus: [
            'Ayda 5000 veri kaydı madenciliği',
            '5-15 Kullanıcı',
            'Premium veri çıkarma',
            'Anında işleme',
            'Yapay zeka destekli veri analizi',
            'Özel veri modelleri',
            'Gerçek zamanlı veri akışı',
            'Gelişmiş API erişimi',
            'Webhook entegrasyonları',
            'Özel raporlama',
            '7/24 öncelikli destek',
            'Kurumsal güvenlik',
            'White-label çözümler',
          ],
          enterprise: [
            'Sınırsız veri madenciliği',
            '15+ Kullanıcı',
            'Kurumsal veri çözümleri',
            'Özel SLA',
            'Özel veri modelleri',
            'Gelişmiş güvenlik ve uyumluluk',
            'Özel veri kaynakları',
            'Özel eğitim ve onboarding',
            'Hesap yöneticisi',
            '7/24 premium destek',
            'Gelişmiş API ve webhook',
            'White-label çözümler',
            'Özel fiyatlandırma',
          ],
        };
        return features[planType];
      }
    } else {
      if (isSaiPlay) {
        const features = {
          free: [
            '5 simulation sessions per month',
            '1 User',
            '3 ready-made scenario templates',
            'Basic performance report',
            'Text-based simulation',
            'Email support',
          ],
          basic: [
            '100 simulation sessions per month',
            '1-5 Users',
            '20+ scenario templates',
            'Voice and text simulation',
            'Detailed performance analysis',
            'Task assignment system',
            'Leaderboard',
            'Basic certification system',
            'Priority support',
          ],
          plus: [
            '500 simulation sessions per month',
            '5-15 Users',
            '50+ scenario templates',
            'Custom scenario creation',
            'Team simulations',
            'Advanced analytics and benchmarking',
            'Personalized development plans',
            'Advanced certification system',
            'Scenario Marketplace access',
            'API access',
            '24/7 priority support',
            'Session recording and playback',
          ],
          enterprise: [
            'Unlimited simulation sessions',
            '15+ Users',
            'Unlimited custom scenarios',
            'On-premise deployment option',
            'Custom SLA',
            'Custom AI models',
            'Full system integration',
            'Advanced security',
            'Custom training & onboarding',
            'Dedicated account manager',
            '24/7 premium support',
            'White-label solutions',
            'Custom pricing',
          ],
        };
        return features[planType];
      } else if (isCVAnalyzer) {
        const features = {
          free: [
            '5 CV analyses per month',
            '1 User',
            'Basic AI insights',
            'Standard processing speed',
            'Email support',
            'Export to PDF',
          ],
          basic: [
            '100 CV analyses per month',
            '1-5 Users',
            'Advanced AI insights',
            'Priority processing',
            'ATS optimization',
            'Keyword analysis',
            'Industry benchmarking',
            'Priority email support',
            'Export to multiple formats',
          ],
          plus: [
            '1500 CV analyses per month',
            '5-15 Users',
            'Premium AI insights',
            'Instant processing',
            'Advanced ATS optimization',
            'Deep keyword analysis',
            'Industry benchmarking',
            'Skill gap analysis',
            'Career path recommendations',
            '24/7 priority support',
            'Custom integrations',
            'API access',
            'White-label reports',
          ],
          enterprise: [
            '3000 CV analyses per month',
            '15+ Users',
            'Enterprise AI solutions',
            'Custom SLA',
            'Custom data models',
            'Advanced security & compliance',
            'Custom integrations',
            'Custom training & onboarding',
            'Dedicated account manager',
            '24/7 premium support',
            'API and webhook access',
            'White-label solutions',
            'Custom pricing',
          ],
        };
        return features[planType];
      } else if (isSAIAgent) {
        const features = {
          free: [
            '10 minutes per month',
            '1 Virtual Assistant',
            'Basic natural language processing',
            'Standard voice quality',
            'Email support',
            'Basic reporting',
          ],
          basic: [
            '1500 minutes per month',
            '3 Virtual Assistants',
            'Advanced NLP capabilities',
            'Multi-language support (10 languages)',
            'Phone integration',
            'WhatsApp and web chat',
            'Basic analytics',
            'Priority support',
            'CSV reporting',
          ],
          plus: [
            '6000 minutes per month',
            '10 Virtual Assistants',
            'Premium NLP and AI',
            'Multi-language support (50+ languages)',
            'Omnichannel integration',
            'CRM integration',
            'Advanced analytics',
            'Sentiment analysis',
            'Custom voice profiles',
            'API access',
            '24/7 priority support',
            'Custom training',
          ],
          enterprise: [
            'Unlimited voice calls',
            'Unlimited Virtual Assistants',
            'On-premise deployment',
            'Custom SLA',
            'Custom AI models',
            'Full system integration',
            'Advanced security',
            'Custom training & onboarding',
            'Dedicated account manager',
            '24/7 premium support',
            'White-label solutions',
            'Custom pricing',
          ],
        };
        return features[planType];
      } else if (isSaliytcs) {
        const features = {
          free: [
            '50 hours of speech analysis per month',
            '1 User',
            'Basic sentiment analysis',
            'Standard reporting',
            'Email support',
            'PDF export',
          ],
          basic: [
            '500 hours of speech analysis per month',
            '1-5 Users',
            'Advanced sentiment analysis',
            'Keyword detection',
            'Trend analysis',
            'Social media monitoring',
            'Dashboard and charts',
            'Excel reporting',
            'Priority support',
          ],
          plus: [
            '2000 hours of analysis per month',
            '5-15 Users',
            'Premium AI analysis',
            'Multi-channel analysis',
            'Predictive analytics',
            'Real-time monitoring',
            'Custom dashboards',
            'API access',
            'Compliance reports',
            'Automated alerts',
            '24/7 priority support',
            'Custom integrations',
          ],
          enterprise: [
            'Unlimited analysis',
            '15+ Users',
            'Enterprise AI solutions',
            'Custom SLA',
            'Custom analysis models',
            'Advanced security',
            'Multi-location support',
            'Custom training',
            'Dedicated account manager',
            '24/7 premium support',
            'White-label solutions',
            'Custom pricing',
          ],
        };
        return features[planType];
      } else if (isSavatar) {
        const features = {
          free: [
            '10 video creations per month',
            '1 User',
            '5 pre-made avatars',
            '10+ language support',
            'Basic video editing',
            'HD quality (720p)',
            'Email support',
          ],
          basic: [
            '100 video creations per month',
            '1-5 Users',
            '50+ pre-made avatars',
            '50+ language support',
            'Advanced video editing',
            'Full HD quality (1080p)',
            'Brand kit integration',
            'Screen recording',
            'Voice cloning',
            'AI Influencer creation',
            'Priority support',
          ],
          plus: [
            '500 video creations per month',
            '5-15 Users',
            '240+ pre-made avatars',
            '140+ language support',
            'Custom avatar creation',
            '4K quality',
            'AI script writer',
            'Multilingual player',
            'Video translation',
            'Advanced AI Influencer',
            'Social media integration',
            'API access',
            'Advanced analytics',
            '24/7 priority support',
            'White-label solutions',
          ],
          enterprise: [
            'Unlimited video creation',
            '15+ Users',
            'Unlimited custom avatars',
            'All languages',
            'Premium AI Influencer',
            'Custom personality profiles',
            'Autonomous content creation',
            'Multi-platform publishing',
            'On-premise deployment option',
            'Custom SLA',
            'Live collaboration',
            'Version control',
            'SSO integration',
            'Custom training',
            'Dedicated account manager',
            '24/7 premium support',
            'Custom pricing',
          ],
        };
        return features[planType];
      } else {
        const features = {
          free: [
            '100 data records per month',
            '1 User',
            'Basic data extraction',
            'Standard processing speed',
            'CSV export',
            'Email support',
          ],
          basic: [
            '2000 data records per month',
            '1-5 Users',
            'Advanced data extraction',
            'Multi-source support',
            'Automatic data cleaning',
            'Excel and JSON export',
            'API access',
            'Scheduled data collection',
            'Priority support',
          ],
          plus: [
            '5000 data records per month',
            '5-15 Users',
            'Premium data extraction',
            'Instant processing',
            'AI-powered data analysis',
            'Custom data models',
            'Real-time data streaming',
            'Advanced API access',
            'Webhook integrations',
            'Custom reporting',
            '24/7 priority support',
            'Enterprise security',
            'White-label solutions',
          ],
          enterprise: [
            'Unlimited data mining',
            '15+ Users',
            'Enterprise data solutions',
            'Custom SLA',
            'Custom data models',
            'Advanced security & compliance',
            'Custom data sources',
            'Custom training & onboarding',
            'Dedicated account manager',
            '24/7 premium support',
            'Advanced API and webhooks',
            'White-label solutions',
            'Custom pricing',
          ],
        };
        return features[planType];
      }
    }
  };

  const getPricing = (product: string) => {
    const productPlans = dbPricing.filter(p => p.product_id === product);

    const fallbacks: Record<string, { name: string; monthlyPrice: string; annualPrice: string }[]> = {
      'cv-analyzer': [
        { name: 'Free', monthlyPrice: '0', annualPrice: '0' },
        { name: 'Basic', monthlyPrice: '99', annualPrice: '990' },
        { name: 'Plus', monthlyPrice: '599', annualPrice: '5990' },
        { name: 'Enterprise', monthlyPrice: 'Custom', annualPrice: 'Custom' },
      ],
      'interview-scheduler': [
        { name: 'Free', monthlyPrice: '0', annualPrice: '0' },
        { name: 'Basic', monthlyPrice: '499', annualPrice: '4990' },
        { name: 'Plus', monthlyPrice: '1499', annualPrice: '14990' },
        { name: 'Enterprise', monthlyPrice: 'Custom', annualPrice: 'Custom' },
      ],
      'saliytcs': [
        { name: 'Free', monthlyPrice: '0', annualPrice: '0' },
        { name: 'Basic', monthlyPrice: '199', annualPrice: '1990' },
        { name: 'Plus', monthlyPrice: '499', annualPrice: '4990' },
        { name: 'Enterprise', monthlyPrice: 'Custom', annualPrice: 'Custom' },
      ],
      'savatar': [
        { name: 'Free', monthlyPrice: '0', annualPrice: '0' },
        { name: 'Basic', monthlyPrice: '299', annualPrice: '2990' },
        { name: 'Plus', monthlyPrice: '699', annualPrice: '6990' },
        { name: 'Enterprise', monthlyPrice: 'Custom', annualPrice: 'Custom' },
      ],
      'sata-miner': [
        { name: 'Free', monthlyPrice: '0', annualPrice: '0' },
        { name: 'Basic', monthlyPrice: '400', annualPrice: '4000' },
        { name: 'Plus', monthlyPrice: '750', annualPrice: '7500' },
        { name: 'Enterprise', monthlyPrice: 'Custom', annualPrice: 'Custom' },
      ],
      'saiplay': [
        { name: 'Free', monthlyPrice: '0', annualPrice: '0' },
        { name: 'Basic', monthlyPrice: '299', annualPrice: '2990' },
        { name: 'Plus', monthlyPrice: '799', annualPrice: '7990' },
        { name: 'Enterprise', monthlyPrice: 'Custom', annualPrice: 'Custom' },
      ],
    };

    if (productPlans.length === 0) {
      return fallbacks[product] || fallbacks['sata-miner'];
    }

    const planOrder = ['free', 'basic', 'plus', 'enterprise'];
    const nameMap: Record<string, string> = { free: 'Free', basic: 'Basic', plus: 'Plus', enterprise: 'Enterprise' };

    return planOrder.map(planName => {
      const dbPlan = productPlans.find(p => p.plan_name === planName);
      if (dbPlan) {
        return {
          name: nameMap[planName],
          monthlyPrice: dbPlan.monthly_price,
          annualPrice: dbPlan.annual_price,
        };
      }
      const fb = fallbacks[product] || fallbacks['sata-miner'];
      return fb.find(f => f.name === nameMap[planName]) || { name: nameMap[planName], monthlyPrice: '0', annualPrice: '0' };
    });
  };

  const pricing = getPricing(selectedProduct);

  const plans = [
    {
      name: 'Free',
      monthlyPrice: pricing[0].monthlyPrice,
      annualPrice: pricing[0].annualPrice,
      icon: Zap,
      iconColor: 'from-slate-500 to-slate-400',
      borderColor: 'border-white/10',
      bgColor: 'from-slate-900/80 to-slate-800/80',
      buttonColor: 'from-slate-500 to-slate-600',
      popular: false,
      features: getFeatures('free', selectedProduct),
    },
    {
      name: 'Basic',
      monthlyPrice: pricing[1].monthlyPrice,
      annualPrice: pricing[1].annualPrice,
      icon: Star,
      iconColor: 'from-sky-500 to-cyan-400',
      borderColor: 'border-sky-500/30',
      bgColor: 'from-slate-900/80 to-slate-800/80',
      buttonColor: 'from-sky-500 to-cyan-400',
      popular: true,
      features: getFeatures('basic', selectedProduct),
    },
    {
      name: 'Plus',
      monthlyPrice: pricing[2].monthlyPrice,
      annualPrice: pricing[2].annualPrice,
      icon: Crown,
      iconColor: 'from-amber-500 to-orange-400',
      borderColor: 'border-amber-500/30',
      bgColor: 'from-slate-900/80 to-slate-800/80',
      buttonColor: 'from-amber-500 to-orange-400',
      popular: false,
      features: getFeatures('plus', selectedProduct),
    },
    {
      name: 'Enterprise',
      monthlyPrice: pricing[3].monthlyPrice,
      annualPrice: pricing[3].annualPrice,
      icon: Shield,
      iconColor: 'from-rose-500 to-pink-400',
      borderColor: 'border-rose-500/30',
      bgColor: 'from-slate-900/80 to-slate-800/80',
      buttonColor: 'from-rose-500 to-pink-400',
      popular: false,
      features: getFeatures('enterprise', selectedProduct),
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 py-16 relative overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-20"></div>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-sky-500/10 rounded-full blur-3xl"></div>
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="inline-block mb-4">
            <span className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest text-sky-400 bg-sky-400/10 border border-sky-400/20">
              {t.pricing.title}
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-tight">
            {t.pricing.title}
          </h1>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto mb-8 font-light">
            {t.pricing.subtitle}
          </p>

          {/* Product Selection */}
          <div className="flex flex-wrap justify-center items-center gap-2 glass rounded-2xl p-2 mb-6 max-w-4xl mx-auto">
            {[
              { id: 'cv-analyzer', name: 'Sanalyzer' },
              { id: 'interview-scheduler', name: 'SAI Agent' },
              { id: 'sata-miner', name: 'SAtA Miner' },
              { id: 'savatar', name: 'Savatar' },
              { id: 'saliytcs', name: 'Saliytcs' },
              { id: 'saiplay', name: 'SaiPlay' },
            ].map((product) => (
              <button
                key={product.id}
                onClick={() => setSelectedProduct(product.id)}
                className={`px-4 py-2.5 rounded-xl font-semibold transition-all duration-300 text-sm ${
                  selectedProduct === product.id
                    ? 'bg-gradient-to-r from-sky-500 to-cyan-400 text-white shadow-lg shadow-sky-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {product.name}
              </button>
            ))}
          </div>

          {/* Billing Toggle */}
          <div className="inline-flex items-center glass rounded-full p-1">
            <button
              onClick={() => setBillingPeriod('monthly')}
              className={`px-6 py-2.5 rounded-full font-semibold transition-all duration-300 text-sm ${
                billingPeriod === 'monthly'
                  ? 'bg-gradient-to-r from-sky-500 to-cyan-400 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {language === 'tr' ? 'Aylık' : 'Monthly'}
            </button>
            <button
              onClick={() => setBillingPeriod('annual')}
              className={`px-6 py-2.5 rounded-full font-semibold transition-all duration-300 relative text-sm ${
                billingPeriod === 'annual'
                  ? 'bg-gradient-to-r from-sky-500 to-cyan-400 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {language === 'tr' ? 'Yıllık' : 'Annual'}
              <span className="absolute -top-2 -right-2 bg-emerald-500 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                -17%
              </span>
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5 max-w-7xl mx-auto">
          {plans.map((plan) => {
            const Icon = plan.icon;
            return (
              <div
                key={plan.name}
                className={`relative glass rounded-2xl border ${plan.borderColor} p-6 hover:bg-white/[0.08] transition-all duration-500 ${
                  plan.popular ? 'scale-105 shadow-glow border-sky-500/40' : ''
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="bg-gradient-to-r from-sky-500 to-cyan-400 text-white px-4 py-1.5 rounded-full text-xs font-semibold shadow-lg">
                      {language === 'tr' ? 'En Popüler' : 'Most Popular'}
                    </span>
                  </div>
                )}

                <div className="text-center mb-6">
                  <div className={`w-12 h-12 bg-gradient-to-br ${plan.iconColor} rounded-2xl flex items-center justify-center mx-auto mb-3`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">{plan.name}</h3>
                  {plan.monthlyPrice === 'Custom' ? (
                    <div className="mb-2">
                      <span className="text-xl font-bold text-white">
                        {language === 'tr' ? 'Özel Fiyatlandırma' : 'Custom Pricing'}
                      </span>
                      <p className="text-sm text-slate-400 mt-2">
                        {language === 'tr' ? 'İhtiyaçlarınıza özel çözüm' : 'Tailored to your needs'}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-center mb-2">
                        <span className="text-3xl font-black text-white">
                          ${billingPeriod === 'monthly' ? plan.monthlyPrice : plan.annualPrice}
                        </span>
                        <span className="text-slate-400 ml-2 text-sm">/{language === 'tr' ? (billingPeriod === 'monthly' ? 'ay' : 'yıl') : (billingPeriod === 'monthly' ? 'month' : 'year')}</span>
                      </div>
                      {plan.monthlyPrice !== '0' && (
                        <p className="text-xs text-slate-500">
                          {billingPeriod === 'monthly'
                            ? (language === 'tr' ? 'Aylık faturalandırılır' : 'Billed monthly')
                            : (language === 'tr' ? `Aylık $${Math.round(Number(plan.annualPrice) / 12)}, yıllık faturalandırılır` : `$${Math.round(Number(plan.annualPrice) / 12)}/month billed annually`)
                          }
                        </p>
                      )}
                    </>
                  )}
                </div>

                <ul className="space-y-3 mb-6">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start space-x-3">
                      <div className="flex-shrink-0">
                        <div className={`w-5 h-5 rounded-full bg-gradient-to-br ${plan.iconColor} flex items-center justify-center`}>
                          <Check className="w-3 h-3 text-white" />
                        </div>
                      </div>
                      <span className="text-slate-300 text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => plan.monthlyPrice === 'Custom' ? setShowContactModal(true) : handleSelectPlan(plan.name)}
                  className={`w-full bg-gradient-to-r ${plan.buttonColor} text-white px-6 py-3.5 rounded-xl font-semibold hover:shadow-lg transition-all duration-300 text-sm`}
                >
                  {plan.monthlyPrice === 'Custom'
                    ? (language === 'tr' ? 'Bize Ulaşın' : 'Contact Us')
                    : plan.monthlyPrice === '0'
                    ? (language === 'tr' ? 'Ücretsiz Başlayın' : 'Get Started Free')
                    : (language === 'tr' ? 'Başlayın' : 'Get Started')
                  }
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-10 text-center">
          <p className="text-slate-400 mb-4 text-sm">
            {language === 'tr'
              ? 'Tüm paketler güvenli veri işleme ve GDPR uygulaması içerir'
              : 'All plans include secure data handling and GDPR compliance'
            }
          </p>
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-slate-500">
            <div className="flex items-center space-x-2">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{language === 'tr' ? 'Ücretsiz plan için kredi kartı gerekmez' : 'No credit card required for Free plan'}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{language === 'tr' ? 'İstediğiniz zaman iptal edin' : 'Cancel anytime'}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{language === 'tr' ? '14 gün para iade garantisi' : '14-day money-back guarantee'}</span>
            </div>
          </div>
        </div>

        {/* Money-Back Guarantee Section */}
        <div className="mt-16 glass rounded-2xl border border-emerald-500/20 p-8">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-start gap-6">
              <div className="flex-shrink-0">
                <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center">
                  <Shield className="w-7 h-7 text-white" />
                </div>
              </div>
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-white mb-3">
                  {language === 'tr'
                    ? '14 Gün Para İade Garantisi'
                    : '14-Day Money-Back Guarantee'
                  }
                </h3>
                <p className="text-slate-400 leading-relaxed mb-4 text-sm">
                  {language === 'tr'
                    ? 'Hizmetimizden memnun kalmazsanız, satın alma tarihinden itibaren 14 gün içinde tam iade talebinde bulunabilirsiniz. Sorulsuz sualsiz, herhangi bir açıklama gerektirmeden ödemenizin tamamını iade ediyoruz.'
                    : "If you're not satisfied with our service, you can request a full refund within 14 days of purchase. No questions asked, no explanation required - we'll refund your payment in full."
                  }
                </p>
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white text-sm">
                        {language === 'tr' ? 'Kolay İade Süreci' : 'Easy Refund Process'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {language === 'tr' ? 'Tek tıkla iade talebinde bulunun' : 'Request refund with one click'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white text-sm">
                        {language === 'tr' ? 'Hızlı İşlem' : 'Fast Processing'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {language === 'tr' ? '3-5 iş günü içinde iade' : 'Refund within 3-5 business days'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-white text-sm">
                        {language === 'tr' ? 'Soru Sorulmaz' : 'No Questions Asked'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {language === 'tr' ? 'Açıklama gerektirmeden iade' : 'Refund without explanation'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 glass rounded-2xl p-8">
          <div className="flex flex-col items-center gap-6">
            <img
              src="/iyzico_ile_ode_horizontal_white.png"
              alt="iyzico ile Öde"
              className="h-10 object-contain brightness-110"
            />
            <img
              src="/logo_band_white@2x.png"
              alt="iyzico payment methods"
              className="h-6 object-contain brightness-110"
            />
          </div>
        </div>

        <div className="mt-10 glass rounded-2xl p-12">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-white mb-4">
              {language === 'tr'
                ? 'Özel Kurumsal Çözüme mi İhtiyacınız Var?'
                : 'Need a Custom Enterprise Solution?'
              }
            </h2>
            <p className="text-lg text-slate-400 font-light">
              {language === 'tr'
                ? 'Kuruluşunuzun ihtiyaçlarına özel fiyatlandırma ve özellikler için bizimle iletişime geçin.'
                : "Contact us for custom pricing and features tailored to your organization's needs."
              }
            </p>
          </div>
          <div className="flex justify-center">
            <button
              onClick={() => setShowContactModal(true)}
              className="bg-gradient-to-r from-sky-500 to-cyan-400 text-white px-8 py-4 rounded-xl font-semibold hover:shadow-lg hover:shadow-sky-500/25 transition-all duration-300"
            >
              {language === 'tr' ? 'Satış Ekibiyle İletişime Geçin' : 'Contact Sales'}
            </button>
          </div>
        </div>
      </div>

      {/* Contact Modal */}
      {showContactModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="glass rounded-3xl max-w-2xl w-full p-8 relative">
            <button
              onClick={() => setShowContactModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <h2 className="text-3xl font-bold text-white mb-2">
              {language === 'tr' ? 'Kurumsal İletişim' : 'Enterprise Contact'}
            </h2>
            <p className="text-slate-400 mb-6">
              {language === 'tr'
                ? 'Formu doldurun, ekibimiz en kısa sürede size dönüş yapacaktır.'
                : 'Fill out the form and our team will get back to you shortly.'
              }
            </p>

            {contactSuccess && (
              <div className="mb-6 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl text-sm">
                {language === 'tr'
                  ? 'Mesajınız başarıyla gönderildi! En kısa sürede size dönüş yapacağız.'
                  : 'Your message was sent successfully! We will get back to you soon.'
                }
              </div>
            )}

            {contactError && (
              <div className="mb-6 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm">
                {contactError}
              </div>
            )}

            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {language === 'tr' ? 'Ad Soyad *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.fullName}
                  onChange={(e) => setContactForm({ ...contactForm, fullName: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                  placeholder={language === 'tr' ? 'Adınız ve soyadınız' : 'Your full name'}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {language === 'tr' ? 'E-posta *' : 'Email *'}
                </label>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                  placeholder={language === 'tr' ? 'email@sirket.com' : 'email@company.com'}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {language === 'tr' ? 'Şirket' : 'Company'}
                </label>
                <input
                  type="text"
                  value={contactForm.company}
                  onChange={(e) => setContactForm({ ...contactForm, company: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                  placeholder={language === 'tr' ? 'Şirket adı' : 'Company name'}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {language === 'tr' ? 'Mesajınız *' : 'Message *'}
                </label>
                <textarea
                  required
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm resize-none"
                  placeholder={language === 'tr' ? 'Detayları paylaşın...' : 'Share details...'}
                />
              </div>

              <button
                type="submit"
                disabled={contactLoading}
                className="w-full bg-gradient-to-r from-sky-500 to-cyan-400 text-white px-6 py-3.5 rounded-xl font-semibold hover:shadow-lg hover:shadow-sky-500/25 transition-all duration-300 disabled:opacity-50 text-sm"
              >
                {contactLoading
                  ? (language === 'tr' ? 'Gönderiliyor...' : 'Sending...')
                  : (language === 'tr' ? 'Gönder' : 'Send')
                }
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
