import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Sparkles, Mail, Lock, Building2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';
import logoWebsite from '../assets/logo_website.png';

export function Login() {
  const navigate = useNavigate();
  const { signIn, user } = useAuth();
  const { language } = useLanguage();
  const t = translations[language];

  const [formData, setFormData] = useState({
    tenantCode: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      const params = new URLSearchParams(window.location.search);
      const pendingPlan = params.get('plan');
      const pendingProduct = params.get('product');

      if (pendingPlan && pendingProduct && (pendingPlan === 'basic' || pendingPlan === 'plus')) {
        navigate(`/checkout?plan=${pendingPlan}&product=${pendingProduct}`);
      } else {
        navigate('/dashboard');
      }
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { error: signInError } = await signIn(formData.email, formData.password, formData.tenantCode);

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
    } else {
      const params = new URLSearchParams(window.location.search);
      const pendingPlan = params.get('plan');
      const pendingProduct = params.get('product');

      if (pendingPlan && pendingProduct && (pendingPlan === 'basic' || pendingPlan === 'plus')) {
        navigate(`/checkout?plan=${pendingPlan}&product=${pendingProduct}`);
      } else {
        navigate('/dashboard');
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-20"></div>
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>

      <div className="relative max-w-md w-full">
        <div className="glass rounded-3xl p-8 shadow-2xl">
          <div className="flex justify-center mb-8">
            <div className="bg-white rounded-2xl px-5 py-3 shadow-lg shadow-black/10">
              <img
                src={logoWebsite}
                alt="SAIPATH"
                className="h-14 w-auto"
              />
            </div>
          </div>

          <div className="mb-8 text-center">
            <h2 className="text-3xl font-bold text-white mb-2">{t.login.title}</h2>
            <p className="text-slate-400">{t.login.subtitle}</p>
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
                  className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                  placeholder={language === 'tr' ? 'Müşteri kodunuzu girin' : 'Enter your tenant code'}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                {t.login.email}
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                  placeholder="john@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                {t.login.password}
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4.5 h-4.5 text-slate-500" />
                <input
                  type="password"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl focus:ring-2 focus:ring-sky-500/50 focus:border-sky-500/50 text-white placeholder-slate-500 transition-all text-sm"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-sky-500 to-cyan-400 text-white py-3.5 rounded-xl font-semibold hover:shadow-lg hover:shadow-sky-500/25 transition-all duration-300 disabled:opacity-50 text-sm"
            >
              {loading ? `${t.login.button}...` : t.login.button}
            </button>
          </form>

          <div className="mt-6 text-center space-y-3">
            <p className="text-slate-400 text-sm">
              {t.login.noAccount}{' '}
              <Link to="/pricing" className="text-sky-400 hover:text-sky-300 font-semibold transition-colors">
                {t.login.signup}
              </Link>
            </p>
            <Link to="/pricing" className="block text-sm text-slate-500 hover:text-slate-300 transition-colors">
              {t.nav.pricing}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
