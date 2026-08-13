import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Sparkles, Mail, Lock, User, Check, Building2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';
import logoWebsite from '../assets/logo_website.png';

export function Signup() {
  const { language } = useLanguage();
  const t = translations[language];
  const [searchParams] = useSearchParams();
  const selectedPlan = searchParams.get('plan') || 'free';
  const selectedProduct = searchParams.get('product') || 'cv-analyzer';
  const userCountParam = searchParams.get('users');
  const [userCount, setUserCount] = useState<number>(userCountParam ? parseInt(userCountParam) : 1);
  const navigate = useNavigate();
  const { signUp, user } = useAuth();

  const [formData, setFormData] = useState({
    tenantCode: '',
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showUserCountSelector, setShowUserCountSelector] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [signupSuccess, setSignupSuccess] = useState(false);

  useEffect(() => {
    if (user && !signupSuccess) {
      const redirectAfterSignup = sessionStorage.getItem('redirectAfterSignup');
      if (redirectAfterSignup) {
        sessionStorage.removeItem('redirectAfterSignup');
        navigate(redirectAfterSignup);
      } else if (selectedPlan !== 'free' && (selectedPlan === 'basic' || selectedPlan === 'plus')) {
        navigate(`/checkout?plan=${selectedPlan}&product=${selectedProduct}`);
      } else {
        navigate('/dashboard');
      }
    }
  }, [user, navigate, selectedPlan, selectedProduct, signupSuccess]);

  const getPlanDetails = () => {
    if (selectedProduct === 'interview-scheduler') {
      return {
        free: { name: 'Free', price: '$0', limit: language === 'tr' ? 'Ayda 100 sesli görüşme' : '100 voice calls/month', features: [language === 'tr' ? 'Temel doğal dil işleme' : 'Basic NLP', language === 'tr' ? 'Temel raporlama' : 'Basic reporting', language === 'tr' ? 'E-posta desteği' : 'Email support'], color: 'from-slate-600 to-slate-500' },
        basic: { name: 'Basic', price: '$99', limit: language === 'tr' ? 'Ayda 1000 sesli görüşme' : '1000 voice calls/month', features: [language === 'tr' ? 'Gelişmiş NLP' : 'Advanced NLP', language === 'tr' ? 'Çok dilli destek (10 dil)' : 'Multi-language (10 languages)', language === 'tr' ? 'Temel analytics' : 'Basic analytics'], color: 'from-sky-500 to-cyan-400' },
        plus: { name: 'Plus', price: '$299', limit: language === 'tr' ? 'Ayda 5000 sesli görüşme' : '5000 voice calls/month', features: [language === 'tr' ? 'Premium NLP ve AI' : 'Premium NLP & AI', language === 'tr' ? 'Çok kanallı entegrasyon' : 'Omnichannel integration', language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support'], color: 'from-amber-500 to-orange-400' },
        enterprise: { name: 'Enterprise', price: language === 'tr' ? 'Özel Fiyatlandırma' : 'Custom Pricing', limit: language === 'tr' ? 'Sınırsız sesli görüşme' : 'Unlimited voice calls', features: [language === 'tr' ? 'On-premise kurulum' : 'On-premise deployment', language === 'tr' ? 'Özel AI modelleri' : 'Custom AI models', language === 'tr' ? 'Hesap yöneticisi' : 'Dedicated account manager'], color: 'from-rose-500 to-pink-400' },
      };
    } else if (selectedProduct === 'saliytcs') {
      return {
        free: { name: 'Free', price: '$0', limit: language === 'tr' ? 'Ayda 50 saat analiz' : '50 hours of analysis/month', features: [language === 'tr' ? 'Temel duygu analizi' : 'Basic sentiment analysis', language === 'tr' ? 'Standart raporlama' : 'Standard reporting', language === 'tr' ? 'E-posta desteği' : 'Email support'], color: 'from-slate-600 to-slate-500' },
        basic: { name: 'Basic', price: '$199', limit: language === 'tr' ? 'Ayda 500 saat analiz' : '500 hours of analysis/month', features: [language === 'tr' ? 'Gelişmiş duygu analizi' : 'Advanced sentiment analysis', language === 'tr' ? 'Sosyal medya izleme' : 'Social media monitoring', language === 'tr' ? 'Dashboard ve grafikler' : 'Dashboard & charts'], color: 'from-sky-500 to-cyan-400' },
        plus: { name: 'Plus', price: '$499', limit: language === 'tr' ? 'Ayda 2000 saat analiz' : '2000 hours of analysis/month', features: [language === 'tr' ? 'Premium AI analizi' : 'Premium AI analysis', language === 'tr' ? 'Öngörücü analitik' : 'Predictive analytics', language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support'], color: 'from-amber-500 to-orange-400' },
        enterprise: { name: 'Enterprise', price: language === 'tr' ? 'Özel Fiyatlandırma' : 'Custom Pricing', limit: language === 'tr' ? 'Sınırsız analiz' : 'Unlimited analysis', features: [language === 'tr' ? 'Kurumsal AI çözümleri' : 'Enterprise AI solutions', language === 'tr' ? 'Özel analiz modelleri' : 'Custom analysis models', language === 'tr' ? 'Hesap yöneticisi' : 'Dedicated account manager'], color: 'from-rose-500 to-pink-400' },
      };
    } else if (selectedProduct === 'data-miner') {
      return {
        free: { name: 'Free', price: '$0', limit: language === 'tr' ? 'Ayda 100 veri kaydı' : '100 data records/month', features: [language === 'tr' ? 'Temel veri çıkarma' : 'Basic data extraction', language === 'tr' ? 'CSV dışa aktarma' : 'CSV export', language === 'tr' ? 'E-posta desteği' : 'Email support'], color: 'from-slate-600 to-slate-500' },
        basic: { name: 'Basic', price: '$49', limit: language === 'tr' ? 'Ayda 1000 veri kaydı' : '1000 data records/month', features: [language === 'tr' ? 'Gelişmiş veri çıkarma' : 'Advanced data extraction', language === 'tr' ? 'Çoklu kaynak desteği' : 'Multi-source support', language === 'tr' ? 'API erişimi' : 'API access'], color: 'from-sky-500 to-cyan-400' },
        plus: { name: 'Plus', price: '$149', limit: language === 'tr' ? 'Sınırsız veri madenciliği' : 'Unlimited data mining', features: [language === 'tr' ? 'Premium veri çıkarma' : 'Premium data extraction', language === 'tr' ? 'Yapay zeka destekli analiz' : 'AI-powered analysis', language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support'], color: 'from-amber-500 to-orange-400' },
        enterprise: { name: 'Enterprise', price: language === 'tr' ? 'Özel Fiyatlandırma' : 'Custom Pricing', limit: language === 'tr' ? 'Sınırsız veri madenciliği' : 'Unlimited data mining', features: [language === 'tr' ? 'Kurumsal veri çözümleri' : 'Enterprise data solutions', language === 'tr' ? 'Özel SLA' : 'Custom SLA', language === 'tr' ? 'Hesap yöneticisi' : 'Dedicated account manager'], color: 'from-rose-500 to-pink-400' },
      };
    } else {
      return {
        free: { name: 'Free', price: '$0', limit: language === 'tr' ? 'Ayda 5 CV analizi' : '5 CV analyses/month', features: [language === 'tr' ? 'Temel yapay zeka içgörüleri' : 'Basic AI insights', language === 'tr' ? 'ATS optimizasyonu' : 'ATS optimization', language === 'tr' ? 'E-posta desteği' : 'Email support'], color: 'from-slate-600 to-slate-500' },
        basic: { name: 'Basic', price: '$150', limit: language === 'tr' ? 'Ayda 150 CV analizi' : '150 CV analyses/month', features: [language === 'tr' ? 'Gelişmiş yapay zeka içgörüleri' : 'Advanced AI insights', language === 'tr' ? 'ATS optimizasyonu' : 'ATS optimization', language === 'tr' ? 'Anahtar kelime analizi' : 'Keyword analysis'], color: 'from-sky-500 to-cyan-400' },
        plus: { name: 'Plus', price: '$750', limit: language === 'tr' ? 'Ayda 1000 CV analizi' : '1000 CV analyses/month', features: [language === 'tr' ? 'Premium yapay zeka içgörüleri' : 'Premium AI insights', language === 'tr' ? 'Gelişmiş ATS optimizasyonu' : 'Advanced ATS optimization', language === 'tr' ? '7/24 öncelikli destek' : '24/7 priority support'], color: 'from-amber-500 to-orange-400' },
        enterprise: { name: 'Enterprise', price: language === 'tr' ? 'Özel Fiyatlandırma' : 'Custom Pricing', limit: language === 'tr' ? 'Ayda 3000 CV analizi' : '3000 CV analyses/month', features: [language === 'tr' ? 'Kurumsal yapay zeka çözümleri' : 'Enterprise AI solutions', language === 'tr' ? 'Özel SLA' : 'Custom SLA', language === 'tr' ? 'Hesap yöneticisi' : 'Dedicated account manager'], color: 'from-rose-500 to-pink-400' },
      };
    }
  };

  const planDetails = getPlanDetails();
  const plan = planDetails[selectedPlan as keyof typeof planDetails];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    const { error: signUpError } = await signUp(
      formData.email,
      formData.password,
      formData.fullName,
      selectedPlan,
      userCount,
      formData.tenantCode
    );

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
    } else {
      setSignupSuccess(true);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-20"></div>
      <div className="absolute top-1/3 left-1/6 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-1/3 right-1/6 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>

      <div className="relative max-w-5xl w-full">
        <div className="grid md:grid-cols-2 gap-8">
          <div className={`bg-gradient-to-br ${plan.color} rounded-3xl p-8 text-white shadow-2xl relative overflow-hidden`}>
            <div className="absolute inset-0 bg-grid opacity-10"></div>
            <div className="relative">
              <div className="flex items-center space-x-3 mb-8">
                <div className="w-12 h-12 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold">
                    {plan.name} {language === 'tr' ? 'Planı' : 'Plan'}
                  </h3>
                  {plan.price.startsWith('$') ? (
                    <p className="text-white/80 text-sm">{plan.price}/{language === 'tr' ? 'ay' : 'month'}</p>
                  ) : (
                    <p className="text-white/80 text-sm">{plan.price}</p>
                  )}
                  <p className="text-xs text-white/60 mt-1">
                    {selectedProduct === 'data-miner'
                      ? (language === 'tr' ? 'Sata Miner' : 'Sata Miner')
                      : (language === 'tr' ? 'Sanalyzer' : 'Sanalyzer')
                    }
                  </p>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div className="flex items-center space-x-3">
                  <div className="w-6 h-6 bg-white/15 rounded-full flex items-center justify-center flex-shrink-0">
                    <Check className="w-4 h-4" />
                  </div>
                  <span className="text-sm">{plan.limit}</span>
                </div>
                {plan.features.map((feature, index) => (
                  <div key={index} className="flex items-center space-x-3">
                    <div className="w-6 h-6 bg-white/15 rounded-full flex items-center justify-center flex-shrink-0">
                      <Check className="w-4 h-4" />
                    </div>
                    <span className="text-sm">{feature}</span>
                  </div>
                ))}
              </div>

              <div className="glass rounded-xl p-4">
                <p className="text-sm text-white/80">
                  {language === 'tr'
                    ? 'Planınızı istediğiniz zaman yükseltebilir veya düşürebilirsiniz. Ücretsiz plan için kredi kartı gerekmez.'
                    : 'You can upgrade or downgrade your plan at any time. No credit card required for Free plan.'
                  }
                </p>
              </div>
            </div>
          </div>

          <div className="glass rounded-3xl p-8 shadow-2xl">
            <div className="flex justify-center mb-6">
              <div className="bg-white rounded-2xl px-5 py-3 shadow-lg shadow-black/10">
                <img
                  src={logoWebsite}
                  alt="SAIPATH"
                  className="h-14 w-auto"
                />
              </div>
            </div>

            {signupSuccess ? (
              <div className="text-center py-8">
                <div className="mb-6 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-6">
                  <div className="flex items-center justify-center mb-4">
                    <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center">
                      <Check className="w-8 h-8 text-emerald-400" />
                    </div>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">
                    {language === 'tr' ? 'Kayıt Başarılı!' : 'Registration Successful!'}
                  </h3>
                  <p className="text-slate-400 mb-4 text-sm">
                    {language === 'tr'
                      ? 'Lütfen e-posta adresinizi kontrol edin ve hesabınızı onaylayın.'
                      : 'Please check your email and confirm your account.'}
                  </p>

                  {(selectedPlan === 'basic' || selectedPlan === 'plus') && (
                    <div className="mt-6 p-4 bg-sky-500/10 border border-sky-500/20 rounded-xl">
                      <p className="text-sky-400 font-semibold mb-2 text-sm">
                        {language === 'tr' ? 'Sonraki Adım:' : 'Next Step:'}
                      </p>
                      <p className="text-slate-400 text-sm mb-4">
                        {language === 'tr'
                          ? 'Giriş yaptıktan sonra iyzico üzerinden güvenli ödeme sayfasına yönlendirileceksiniz.'
                          : 'After signing in, you will be redirected to the secure iyzico payment page.'}
                      </p>
                      <div className="flex justify-center">
                        <img
                          src="/iyzico_ile_ode_colored_horizontal.png"
                          alt="iyzico ile Öde"
                          className="h-7 object-contain brightness-110"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  to={`/login${(selectedPlan === 'basic' || selectedPlan === 'plus') ? `?plan=${selectedPlan}&product=${selectedProduct}` : ''}`}
                  className="inline-block px-6 py-3 bg-gradient-to-r from-sky-500 to-cyan-400 text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-sky-500/25 transition-all duration-300 text-sm"
                >
                  {language === 'tr' ? 'Giriş Sayfasına Git' : 'Go to Login Page'}
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-8">
                  <h2 className="text-3xl font-bold text-white mb-2">{t.signup.title}</h2>
                  <p className="text-slate-400 text-sm">{t.signup.subtitle}</p>
                </div>

                {error && (
                  <div className="mb-6 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm">
                    {error}
                  </div>
                )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {language === 'tr' ? 'Müşteri Kodu' : 'Tenant Code'}
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={formData.tenantCode}
                    onChange={(e) => setFormData({ ...formData, tenantCode: e.target.value })}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                    placeholder={language === 'tr' ? 'Müşteri kodunuzu girin' : 'Enter your tenant code'}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {language === 'tr' ? 'Ad Soyad' : 'Full Name'}
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                    placeholder="John Doe"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {t.signup.email}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                    placeholder="john@example.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {t.signup.password}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                  <input
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  {language === 'tr' ? 'Şifre Tekrar' : 'Confirm Password'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                  <input
                    type="password"
                    required
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full bg-gradient-to-r ${plan.color} text-white py-3 rounded-xl font-semibold hover:shadow-lg transition-all duration-300 disabled:opacity-50 text-sm`}
              >
                {loading ? `${t.signup.button}...` : t.signup.button}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-slate-400 text-sm">
                {t.signup.hasAccount}{' '}
                <Link to="/login" className="text-sky-400 hover:text-sky-300 font-semibold transition-colors">
                  {t.signup.login}
                </Link>
              </p>
            </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
