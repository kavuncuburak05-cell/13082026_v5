import { Link, useLocation } from 'react-router-dom';
import { LogOut, User, ChevronDown, Globe, LayoutDashboard, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';
import { useState } from 'react';
import logoWebsite from '../assets/logo_website.png';

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { user, userProfile, signOut } = useAuth();
  const { language, setLanguage } = useLanguage();
  const t = translations[language];
  const [productsOpen, setProductsOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const isActive = (path: string) => {
    return location.pathname === path;
  };


  return (
    <div className="min-h-screen bg-slate-950">
      <header className="glass-dark sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-3 group">
              <div className="bg-white rounded-2xl px-4 py-2 group-hover:shadow-xl group-hover:shadow-white/10 transition-all duration-300 group-hover:scale-105 shadow-lg shadow-black/10">
                <img
                  src={logoWebsite}
                  alt="SAIPATH"
                  className="h-12 w-auto"
                />
              </div>
            </Link>
            <nav className="hidden md:flex items-center space-x-10">
              <Link
                to="/"
                className={`transition-all text-sm font-semibold tracking-wide ${
                  isActive('/') ? 'text-sky-400' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.nav.home}
              </Link>
              <div className="relative">
                <button
                  onClick={() => setProductsOpen(!productsOpen)}
                  onMouseEnter={() => setProductsOpen(true)}
                  className="flex items-center space-x-1 transition-all text-sm font-semibold tracking-wide text-slate-300 hover:text-white"
                >
                  <span>{t.nav.products}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${productsOpen ? 'rotate-180' : ''}`} />
                </button>
                {productsOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setProductsOpen(false)}
                    />
                    <div
                      onMouseLeave={() => setProductsOpen(false)}
                      className="absolute top-full left-0 mt-4 w-80 glass-dark rounded-2xl py-3 px-2 z-50 shadow-2xl"
                    >
                      <div className="space-y-1">
                        <Link
                          to="/product"
                          className="block group hover:bg-white/5 rounded-xl p-4 transition-all"
                          onClick={() => setProductsOpen(false)}
                        >
                          <h4 className="font-semibold text-white mb-1 group-hover:text-sky-400 transition-colors text-sm">
                            Sanalyzer
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {language === 'tr' ? 'Yapay zeka destekli özgeçmiş analizi ve aday eşleştirme ile kolaylaştırılmış işe alım' : 'AI-powered resume analysis and candidate matching for streamlined recruitment'}
                          </p>
                        </Link>
                        <Link
                          to="/sai-agent"
                          className="block group hover:bg-white/5 rounded-xl p-4 transition-all"
                          onClick={() => setProductsOpen(false)}
                        >
                          <h4 className="font-semibold text-white mb-1 group-hover:text-sky-400 transition-colors text-sm">
                            SAI Agent
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {language === 'tr' ? 'Bulut ve on-premise yapay zeka destekli sanal asistan çözümü' : 'Cloud and on-premise AI-powered virtual assistant solution'}
                          </p>
                        </Link>
                        <Link
                          to="/product"
                          className="block group hover:bg-white/5 rounded-xl p-4 transition-all"
                          onClick={() => setProductsOpen(false)}
                        >
                          <h4 className="font-semibold text-white mb-1 group-hover:text-sky-400 transition-colors text-sm">
                            SAtA Miner
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {language === 'tr' ? 'Kodsuz web veri çıkarma ve otomatik veri toplama için güçlü tarayıcı eklentisi' : 'Powerful browser extension for no-code web data extraction and automated data collection'}
                          </p>
                        </Link>
                        <Link
                          to="/saliytcs-product"
                          className="block group hover:bg-white/5 rounded-xl p-4 transition-all"
                          onClick={() => setProductsOpen(false)}
                        >
                          <h4 className="font-semibold text-white mb-1 group-hover:text-sky-400 transition-colors text-sm">
                            Saliytcs
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {language === 'tr' ? 'Konuşma ve metin analitiği platformu ile sosyal medya ve çağrı merkezi analizi' : 'Speech and text analytics platform with social media and call center analysis'}
                          </p>
                        </Link>
                        <Link
                          to="/saiplay-product"
                          className="block group hover:bg-white/5 rounded-xl p-4 transition-all"
                          onClick={() => setProductsOpen(false)}
                        >
                          <h4 className="font-semibold text-white mb-1 group-hover:text-sky-400 transition-colors text-sm">
                            SaiPlay
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {language === 'tr' ? 'Yapay zeka destekli simülasyon ve eğitim platformu ile ekip yetkinlik geliştirme' : 'AI-powered simulation and training platform for team competency development'}
                          </p>
                        </Link>
                      </div>
                    </div>
                  </>
                )}
              </div>
              <Link
                to="/about"
                className={`transition-all text-sm font-semibold tracking-wide ${
                  isActive('/about') ? 'text-sky-400' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.nav.about}
              </Link>
              <Link
                to="/pricing"
                className={`transition-all text-sm font-semibold tracking-wide ${
                  isActive('/pricing') ? 'text-sky-400' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.nav.pricing}
              </Link>
              <div className="relative">
                <button
                  onClick={() => setLangOpen(!langOpen)}
                  className="flex items-center space-x-1.5 transition-all text-sm font-semibold text-slate-400 hover:text-white"
                >
                  <Globe className="w-4 h-4" />
                  <span>{language.toUpperCase()}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${langOpen ? 'rotate-180' : ''}`} />
                </button>
                {langOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setLangOpen(false)}
                    />
                    <div className="absolute top-full right-0 mt-3 w-36 glass-dark rounded-xl py-1 z-50 shadow-2xl">
                      <button
                        onClick={() => {
                          setLanguage('tr');
                          setLangOpen(false);
                        }}
                        className={`w-full px-4 py-2.5 text-left hover:bg-white/5 transition-colors text-sm flex items-center gap-2 ${
                          language === 'tr' ? 'text-sky-400 font-semibold' : 'text-slate-300'
                        }`}
                      >
                        <span className="text-base">🇹🇷</span>
                        <span>Türkçe</span>
                      </button>
                      <button
                        onClick={() => {
                          setLanguage('en');
                          setLangOpen(false);
                        }}
                        className={`w-full px-4 py-2.5 text-left hover:bg-white/5 transition-colors text-sm flex items-center gap-2 ${
                          language === 'en' ? 'text-sky-400 font-semibold' : 'text-slate-300'
                        }`}
                      >
                        <span className="text-base">🇬🇧</span>
                        <span>English</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    className="flex items-center space-x-2 glass px-4 py-2 rounded-xl hover:bg-white/10 transition-all"
                  >
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-500 to-cyan-400 flex items-center justify-center">
                      <User className="w-3.5 h-3.5 text-white" />
                    </div>
                    <span className="text-sm font-medium text-slate-200">
                      {userProfile?.full_name || user.email}
                    </span>
                    <span className="text-xs font-semibold text-sky-400 bg-sky-400/10 px-2 py-0.5 rounded-md border border-sky-400/20">
                      {userProfile?.plan_type?.toUpperCase()}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {userMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setUserMenuOpen(false)}
                      />
                      <div className="absolute top-full right-0 mt-3 w-56 glass-dark rounded-xl py-2 z-50 shadow-2xl">
                        <Link
                          to="/dashboard"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-3 px-4 py-3 hover:bg-white/5 transition-colors"
                        >
                          <LayoutDashboard className="w-4 h-4 text-slate-400" />
                          <span className="text-sm font-medium text-slate-200">{t.nav.dashboard}</span>
                        </Link>
                        <Link
                          to="/profile"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center space-x-3 px-4 py-3 hover:bg-white/5 transition-colors"
                        >
                          <User className="w-4 h-4 text-slate-400" />
                          <span className="text-sm font-medium text-slate-200">{language === 'tr' ? 'Profil' : 'Profile'}</span>
                        </Link>
                        {userProfile?.role === 'admin' && (
                          <Link
                            to="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center space-x-3 px-4 py-3 hover:bg-white/5 transition-colors"
                          >
                            <Shield className="w-4 h-4 text-slate-400" />
                            <span className="text-sm font-medium text-slate-200">{language === 'tr' ? 'Admin Panel' : 'Admin Panel'}</span>
                          </Link>
                        )}
                        <div className="border-t border-white/5 my-1"></div>
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            signOut();
                          }}
                          className="flex items-center space-x-3 px-4 py-3 hover:bg-red-500/10 transition-colors w-full text-left"
                        >
                          <LogOut className="w-4 h-4 text-red-400" />
                          <span className="text-sm font-medium text-red-400">{t.nav.logout}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <Link
                  to="/login"
                  className="bg-gradient-to-r from-sky-500 to-cyan-400 text-white px-6 py-2.5 rounded-xl hover:shadow-lg hover:shadow-sky-500/20 transition-all duration-300 text-sm font-semibold"
                >
                  {t.nav.login}
                </Link>
              )}
            </nav>
          </div>
        </div>
      </header>

      <main>{children}</main>

      <footer className="relative bg-slate-950 border-t border-white/5 pt-16 pb-8 overflow-hidden">
        <div className="absolute inset-0 bg-dot-pattern opacity-20"></div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-10 mb-12">
            <div>
              <div className="bg-white/95 rounded-xl px-3 py-1.5 inline-block mb-4">
                <img src={logoWebsite} alt="SAIPATH" className="h-9 w-auto" />
              </div>
              <p className="text-slate-500 text-sm leading-relaxed">
                {t.footer.subsidiary}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-white text-sm mb-4 uppercase tracking-wider">{language === 'tr' ? 'Ürün' : 'Product'}</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li><a href="#" className="hover:text-sky-400 transition-colors">{language === 'tr' ? 'Özellikler' : 'Features'}</a></li>
                <li><Link to="/pricing" className="hover:text-sky-400 transition-colors">{t.nav.pricing}</Link></li>
                <li><a href="#" className="hover:text-sky-400 transition-colors">FAQ</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white text-sm mb-4 uppercase tracking-wider">{language === 'tr' ? 'Şirket' : 'Company'}</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li><a href="#" className="hover:text-sky-400 transition-colors">{language === 'tr' ? 'Hakkımızda' : 'About Us'}</a></li>
                <li><a href="#" className="hover:text-sky-400 transition-colors">{language === 'tr' ? 'İletişim' : 'Contact'}</a></li>
                <li><a href="#" className="hover:text-sky-400 transition-colors">Blog</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white text-sm mb-4 uppercase tracking-wider">{language === 'tr' ? 'Yasal' : 'Legal'}</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li>
                  <Link to="/privacy" className="hover:text-sky-400 transition-colors">
                    {t.footer.privacy}
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-sky-400 transition-colors">
                    {t.footer.terms}
                  </Link>
                </li>
                <li>
                  <Link to="/refund-policy" className="hover:text-sky-400 transition-colors">
                    {language === 'tr' ? 'İade Politikası' : 'Refund Policy'}
                  </Link>
                </li>
                <li>
                  <Link to="/distance-sales-agreement" className="hover:text-sky-400 transition-colors">
                    {language === 'tr' ? 'Mesafeli Satış Sözleşmesi' : 'Distance Sales Agreement'}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/5 pt-8 text-center text-sm text-slate-500">
            <p>&copy; 2025 SAIPATH. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
