import { Sparkles, Target, Zap, TrendingUp, Users, Award, Clock, DollarSign, BarChart3, Shield, Smile, Lightbulb, MessageSquare, Instagram, FileCheck, CheckCircle, UserCheck, FileText, Database, Globe, Download, RefreshCw, Link as LinkIcon, Code, Search, BookOpen, Brain, Newspaper, TrendingUp as TrendingUpIcon } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { translations } from '../translations';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export function Product() {
  const { language } = useLanguage();
  const t = translations[language];
  const navigate = useNavigate();
  const [selectedProduct, setSelectedProduct] = useState<'cv-analyzer' | 'data-miner' | 'sai-agent' | 'saliytcs' | 'savatar' | 'saiplay'>('cv-analyzer');

  useEffect(() => {
    if (selectedProduct === 'sai-agent') {
      navigate('/sai-agent');
    } else if (selectedProduct === 'saliytcs') {
      navigate('/saliytcs-product');
    } else if (selectedProduct === 'savatar') {
      navigate('/savatar');
    } else if (selectedProduct === 'saiplay') {
      navigate('/saiplay-product');
    }
  }, [selectedProduct, navigate]);

  return (
    <div className="py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-500 bg-clip-text text-transparent mb-4">
            {language === 'tr' ? 'Ürünlerimiz' : 'Our Products'}
          </h1>
          <p className="text-lg text-slate-600 max-w-3xl mx-auto mb-6">
            {language === 'tr' ? 'Yapay zeka destekli otomasyon çözümlerimizle iş süreçlerinizi geliştirin' : 'Enhance your business processes with our AI-powered automation solutions'}
          </p>

          {/* Product Selection */}
          <div className="flex flex-wrap justify-center items-center gap-2 bg-white rounded-2xl p-2 border-2 border-slate-200 shadow-sm mb-8 max-w-4xl mx-auto">
            {[
              { id: 'cv-analyzer', name: 'Sanalyzer' },
              { id: 'sai-agent', name: 'SAI Agent' },
              { id: 'data-miner', name: 'SAtA Miner' },
              { id: 'savatar', name: 'Savatar' },
              { id: 'saliytcs', name: 'Saliytcs' },
              { id: 'saiplay', name: 'SaiPlay' },
            ].map((product) => (
              <button
                key={product.id}
                onClick={() => setSelectedProduct(product.id as any)}
                className={`px-4 py-2 rounded-xl font-semibold transition-all duration-300 text-sm ${
                  selectedProduct === product.id
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {product.name}
              </button>
            ))}
          </div>
        </div>

        {selectedProduct === 'cv-analyzer' ? (
          <>
        {/* Sanalyzer Content */}
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-slate-900 mb-3">{t.product.title}</h2>
          <p className="text-xl text-slate-600 font-semibold mb-3">
            {t.product.subtitle}
          </p>
          <p className="text-base text-slate-600 max-w-4xl mx-auto leading-relaxed">
            {t.product.description}
          </p>
        </div>

        {/* Main Goal */}
        <div className="bg-gradient-to-br from-blue-600 to-cyan-500 rounded-2xl p-8 mb-10 text-white">
          <div className="flex items-start space-x-4">
            <Target className="w-10 h-10 flex-shrink-0" />
            <div>
              <h2 className="text-2xl font-bold mb-3">{t.product.mainGoal.title}</h2>
              <p className="text-base leading-relaxed">
                {t.product.mainGoal.description}
              </p>
            </div>
          </div>
        </div>

        {/* Key Features */}
        <div className="mb-10">
          <h2 className="text-2xl font-bold text-slate-900 mb-2 text-center">{language === 'tr' ? 'Her Büyüme Aşaması için Özelleştirilebilir İşe Alım Otomasyonu' : 'Customizable Recruitment Automation for Every Stage of Growth'}</h2>
          <p className="text-base text-slate-600 text-center mb-8 max-w-3xl mx-auto">{language === 'tr' ? 'Tüm işe alım sürecinizi tek platformda yönetin' : 'Manage your entire recruitment process on one platform'}</p>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* High-Volume ATS */}
            <div className="bg-white rounded-xl p-4 shadow-lg border-2 border-slate-200 hover:border-blue-500 transition-all">
              <div className="bg-gradient-to-br from-blue-600 to-cyan-500 rounded-xl p-3 mb-3">
                <h3 className="text-base font-bold text-white text-center">{language === 'tr' ? 'Yüksek Hacimli ATS' : 'High-Volume ATS'}</h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <MessageSquare className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Her kanal için otomatik iş akışları ve sohbet yapay zekaları ile manuel kaynak aramayı değiştirin' : 'Replace manual sourcing with automated workflows and conversational AIs for every channel'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Award className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Özelleştirilebilir açılış sayfaları ve iş listeleme' : 'Customizable landing pages & job listing'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Clock className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Takvim senkronizasyonu + kendi kendine zamanlama' : 'Calendar sync + self scheduling'}</p>
                </div>
              </div>
            </div>

            {/* Social Media Sourcing */}
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-cyan-500 transition-all">
              <div className="bg-gradient-to-br from-cyan-600 to-blue-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">{language === 'tr' ? 'Sosyal Medya Kaynak Bulma ve Aday Etkileşimi' : 'Social Media Sourcing and Candidate Engagement'}</h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Instagram className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Dönüşüm oranlarınızı maksimize etmek için özel akışlar' : 'Custom flows to maximize your conversion rates'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <CheckCircle className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Meta ile tam entegre' : 'Fully integrated with Meta'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Shield className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'İşletme onaylı hatlar ve kanallar' : 'Business verified lines and channels'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <BarChart3 className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Reklam satın alma' : 'Ad-buying'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <TrendingUp className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Potansiyel müşteri reklamı entegre gösterge paneli' : 'Lead ad integrated dashboard'}</p>
                </div>
              </div>
            </div>

            {/* Pre-screening and Assessment */}
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-purple-500 transition-all">
              <div className="bg-gradient-to-br from-purple-600 to-pink-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">{language === 'tr' ? 'Ön Eleme ve Değerlendirme' : 'Pre-screening and Assessment'}</h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Sparkles className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Özgeçmiş olmadan bile adayları dakikalar içinde puanlayın ve sıralayın' : 'Score and rank candidates in less than minutes even without a resume'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <UserCheck className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Akıllı aday eleme ve filtreleme' : 'Smart candidate screening and filtering'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <MessageSquare className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Dil yeterlilik testleri' : 'Language proficiency tests'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <FileCheck className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Ses, video ve metin değerlendirmeleri' : 'Audio, video and text evaluations'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Award className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'İşe özel aday puanlama sistemi' : 'Job specific candidate scoring system'}</p>
                </div>
              </div>
            </div>

            {/* Pre-Employment Document Validation */}
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-green-500 transition-all">
              <div className="bg-gradient-to-br from-green-600 to-emerald-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">{language === 'tr' ? 'İşe Alım Öncesi Belge Doğrulama' : 'Pre-Employment Document Validation'}</h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Zap className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Her yeni işe alım için kişiselleştirilmiş yolculukla hızlı doğrulama' : 'Fast-track validation with a personalized journey for every new hire'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <TrendingUp className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Hazırlığı iyileştirmek ve kayıp oranını düşürmek için işe başlama dizisi iş akışları' : 'Onboarding sequence workflows to improve readiness and lower churn'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <FileText className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Evrensel belge toplama, tanıma ve doğrulama' : 'Universal document collection, recognition and validation'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{language === 'tr' ? 'Sözleşmeler, imzalar ve e-imzalar' : 'Contracts, sign-offs and e-signatures'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* How It Works */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">{t.product.howItWorks.title}</h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <Zap className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t.product.howItWorks.step1.title}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t.product.howItWorks.step1.description}
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-cyan-100 rounded-xl flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-cyan-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t.product.howItWorks.step2.title}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t.product.howItWorks.step2.description}
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <Lightbulb className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t.product.howItWorks.step3.title}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t.product.howItWorks.step3.description}
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-cyan-100 rounded-xl flex items-center justify-center mb-4">
                <Award className="w-8 h-8 text-cyan-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{t.product.howItWorks.step4.title}</h3>
              <p className="text-slate-600 leading-relaxed">
                {t.product.howItWorks.step4.description}
              </p>
            </div>
          </div>
        </div>

        {/* Company Benefits */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">{t.product.benefits.title}</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
                <Clock className="w-7 h-7 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{t.product.benefits.time.title}</h3>
              <p className="text-slate-600 text-sm">{t.product.benefits.time.description}</p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-7 h-7 text-green-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{t.product.benefits.quality.title}</h3>
              <p className="text-slate-600 text-sm">{t.product.benefits.quality.description}</p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <TrendingUp className="w-7 h-7 text-blue-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{t.product.benefits.proactive.title}</h3>
              <p className="text-slate-600 text-sm">{t.product.benefits.proactive.description}</p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center mb-4">
                <DollarSign className="w-7 h-7 text-yellow-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{t.product.benefits.cost.title}</h3>
              <p className="text-slate-600 text-sm">{t.product.benefits.cost.description}</p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <BarChart3 className="w-7 h-7 text-purple-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{t.product.benefits.experience.title}</h3>
              <p className="text-slate-600 text-sm">{t.product.benefits.experience.description}</p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-pink-100 rounded-lg flex items-center justify-center mb-4">
                <Smile className="w-7 h-7 text-pink-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{t.product.benefits.innovation.title}</h3>
              <p className="text-slate-600 text-sm">{t.product.benefits.innovation.description}</p>
            </div>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">{t.product.comparison.title}</h2>
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-blue-600 to-cyan-500 text-white">
                  <tr>
                    <th className="px-6 py-4 text-left font-semibold">{t.product.comparison.headers.area}</th>
                    <th className="px-6 py-4 text-left font-semibold">{t.product.comparison.headers.traditional}</th>
                    <th className="px-6 py-4 text-left font-semibold">{t.product.comparison.headers.saipath}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{t.product.comparison.rows.screening.area}</td>
                    <td className="px-6 py-4 text-slate-600">{t.product.comparison.rows.screening.traditional}</td>
                    <td className="px-6 py-4 text-green-600 font-semibold">{t.product.comparison.rows.screening.saipath}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{t.product.comparison.rows.cost.area}</td>
                    <td className="px-6 py-4 text-slate-600">{t.product.comparison.rows.cost.traditional}</td>
                    <td className="px-6 py-4 text-green-600 font-semibold">{t.product.comparison.rows.cost.saipath}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{t.product.comparison.rows.consistency.area}</td>
                    <td className="px-6 py-4 text-slate-600">{t.product.comparison.rows.consistency.traditional}</td>
                    <td className="px-6 py-4 text-green-600 font-semibold">{t.product.comparison.rows.consistency.saipath}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{t.product.comparison.rows.matching.area}</td>
                    <td className="px-6 py-4 text-slate-600">{t.product.comparison.rows.matching.traditional}</td>
                    <td className="px-6 py-4 text-green-600 font-semibold">{t.product.comparison.rows.matching.saipath}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{t.product.comparison.rows.satisfaction.area}</td>
                    <td className="px-6 py-4 text-slate-600">{t.product.comparison.rows.satisfaction.traditional}</td>
                    <td className="px-6 py-4 text-green-600 font-semibold">{t.product.comparison.rows.satisfaction.saipath}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Strategic Impact */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-12 text-white">
          <div className="flex items-start space-x-4">
            <Users className="w-12 h-12 flex-shrink-0 text-cyan-400" />
            <div>
              <h2 className="text-3xl font-bold mb-4">{t.product.strategic.title}</h2>
              <p className="text-lg leading-relaxed text-slate-200">
                {t.product.strategic.description}
              </p>
            </div>
          </div>
        </div>
        </>
        ) : selectedProduct === 'data-miner' ? (
          <>
        {/* Sata Miner Content */}
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-slate-900 mb-4">Sata Miner</h2>
          <p className="text-2xl text-slate-600 font-semibold mb-4">
            {language === 'tr' ? 'Web Veri Çıkarma ve Otomasyon Platformu' : 'Web Data Extraction and Automation Platform'}
          </p>
          <p className="text-lg text-slate-600 max-w-4xl mx-auto leading-relaxed">
            {language === 'tr'
              ? 'Sata Miner, kod yazmadan web sitelerinden veri çıkarmanızı sağlayan güçlü bir otomasyon çözümüdür. Otomatik veri toplama, sayfa gezinme ve form doldurma özellikleriyle iş süreçlerinizi hızlandırın.'
              : 'Sata Miner is a powerful automation solution that enables you to extract data from websites without coding. Accelerate your business processes with automatic data collection, page navigation, and form filling features.'
            }
          </p>
        </div>

        {/* Main Goal */}
        <div className="bg-gradient-to-br from-blue-600 to-cyan-500 rounded-2xl p-12 mb-16 text-white">
          <div className="flex items-start space-x-4">
            <Database className="w-12 h-12 flex-shrink-0" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {language === 'tr' ? 'Ana Hedef' : 'Main Goal'}
              </h2>
              <p className="text-xl leading-relaxed">
                {language === 'tr'
                  ? 'Teknik bilgi gerektirmeden web verilerini otomatik olarak toplamak, işlemek ve analiz etmek. Veri madenciliği süreçlerini basitleştirerek işletmelerin zamandan ve maliyetten tasarruf etmesini sağlamak.'
                  : 'Automatically collect, process, and analyze web data without requiring technical knowledge. Simplify data mining processes to save businesses time and costs.'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Key Features */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-3 text-center">
            {language === 'tr' ? 'Temel Özellikler' : 'Key Features'}
          </h2>
          <p className="text-lg text-slate-600 text-center mb-12 max-w-3xl mx-auto">
            {language === 'tr' ? 'Güçlü veri çıkarma ve otomasyon araçları' : 'Powerful data extraction and automation tools'}
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* No-Code Data Extraction */}
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-blue-500 transition-all">
              <div className="bg-gradient-to-br from-blue-600 to-cyan-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Kodsuz Veri Çıkarma' : 'No-Code Data Extraction'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Code className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Kod yazmadan veri çıkarma' : 'Extract data without writing code'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? '15,000+ web sitesi için hazır şablonlar' : 'Pre-built templates for 15,000+ websites'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Zap className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Tek tıkla veri çıkarma' : 'One-click data extraction'}
                  </p>
                </div>
              </div>
            </div>

            {/* Automation Features */}
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-cyan-500 transition-all">
              <div className="bg-gradient-to-br from-cyan-600 to-blue-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Otomasyon Özellikleri' : 'Automation Features'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <RefreshCw className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Otomatik sayfa gezinme ve sayfalama' : 'Automatic page navigation and pagination'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <FileCheck className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Form doldurma otomasyonu' : 'Form filling automation'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <LinkIcon className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Bağlantı takibi ve tıklama otomasyonu' : 'Link following and click automation'}
                  </p>
                </div>
              </div>
            </div>

            {/* Export & Integration */}
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-purple-500 transition-all">
              <div className="bg-gradient-to-br from-purple-600 to-pink-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Dışa Aktarma ve Entegrasyon' : 'Export & Integration'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Download className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'CSV, Excel ve JSON formatlarında dışa aktarma' : 'Export to CSV, Excel, and JSON formats'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Database className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Toplu veri çıkarma' : 'Bulk data extraction'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Globe className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'API entegrasyonları' : 'API integrations'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Use Cases */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">
            {language === 'tr' ? 'Kullanım Senaryoları' : 'Use Cases'}
          </h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <DollarSign className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Fiyat Takibi' : 'Price Monitoring'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Rakip ürün fiyatlarını otomatik olarak takip edin ve fiyat değişikliklerini analiz edin.'
                  : 'Automatically track competitor product prices and analyze price changes.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-cyan-100 rounded-xl flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-cyan-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'İletişim Bilgileri Toplama' : 'Contact Information Collection'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Web sitelerinden e-posta, telefon ve diğer iletişim bilgilerini toplayın.'
                  : 'Collect email, phone, and other contact information from websites.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <BarChart3 className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Pazar Araştırması' : 'Market Research'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Sektör verilerini toplayarak pazar trendlerini ve fırsatları belirleyin.'
                  : 'Identify market trends and opportunities by collecting industry data.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-cyan-100 rounded-xl flex items-center justify-center mb-4">
                <FileText className="w-8 h-8 text-cyan-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'İçerik Toplama' : 'Content Aggregation'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Haber, blog ve sosyal medya içeriklerini otomatik olarak toplayın.'
                  : 'Automatically collect news, blog, and social media content.'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Benefits */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">
            {language === 'tr' ? 'Şirketler İçin Faydalar' : 'Benefits for Companies'}
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
                <Clock className="w-7 h-7 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Zaman Tasarrufu' : 'Time Savings'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Manuel veri toplama işlemlerini otomatikleştirerek saatler kazanın.'
                  : 'Save hours by automating manual data collection processes.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-7 h-7 text-green-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Yüksek Doğruluk' : 'High Accuracy'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'İnsan hatasını ortadan kaldırarak veri kalitesini artırın.'
                  : 'Improve data quality by eliminating human error.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <TrendingUp className="w-7 h-7 text-blue-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Ölçeklenebilirlik' : 'Scalability'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Sınırsız sayıda veri kaynağından aynı anda veri toplayın.'
                  : 'Collect data from unlimited sources simultaneously.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center mb-4">
                <DollarSign className="w-7 h-7 text-yellow-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Maliyet Azaltma' : 'Cost Reduction'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Veri toplama maliyetlerini %80\'e kadar düşürün.'
                  : 'Reduce data collection costs by up to 80%.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <Sparkles className="w-7 h-7 text-purple-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Kolay Kullanım' : 'Easy to Use'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Teknik bilgi gerektirmeden herkes kullanabilir.'
                  : 'Anyone can use it without technical knowledge.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-pink-100 rounded-lg flex items-center justify-center mb-4">
                <Award className="w-7 h-7 text-pink-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Güvenilirlik' : 'Reliability'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Bot tespitinden kaçınarak kesintisiz veri toplama.'
                  : 'Uninterrupted data collection by avoiding bot detection.'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Strategic Impact */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-12 text-white">
          <div className="flex items-start space-x-4">
            <Database className="w-12 h-12 flex-shrink-0 text-cyan-400" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {language === 'tr' ? 'Stratejik Etki' : 'Strategic Impact'}
              </h2>
              <p className="text-lg leading-relaxed text-slate-200">
                {language === 'tr'
                  ? 'Sata Miner, işletmelerin veri odaklı kararlar almasını sağlayan kritik bir araçtır. Pazar verilerini, rakip bilgilerini ve müşteri içgörülerini otomatik olarak toplayarak rekabet avantajı kazanmanıza yardımcı olur. Veri toplama süreçlerini demokratikleştirerek, teknik ekip gerektirmeden her departmanın veri analitiğinden faydalanmasını mümkün kılar.'
                  : 'Sata Miner is a critical tool that enables businesses to make data-driven decisions. It helps you gain competitive advantage by automatically collecting market data, competitor information, and customer insights. By democratizing data collection processes, it enables every department to benefit from data analytics without requiring a technical team.'
                }
              </p>
            </div>
          </div>
        </div>
        </>
        ) : null}
      </div>
    </div>
  );
}
