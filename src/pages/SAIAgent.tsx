import { Mic, Phone, MessageSquare, Cloud, Server, Shield, Zap, Globe, Users, CheckCircle, Clock, BarChart3, Sparkles, Headphones, Brain, Bot, Settings, TrendingUp, Award, DollarSign, Play, ArrowRight } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';

export function SAIAgent() {
  const { language } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-slate-900 mb-4">SAI Agent</h1>
          <p className="text-2xl text-slate-600 font-semibold mb-4">
            {language === 'tr'
              ? 'Yapay Zeka Destekli Sanal Asistan Platformu'
              : 'AI-Powered Virtual Assistant Platform'}
          </p>
          <p className="text-lg text-slate-600 max-w-4xl mx-auto leading-relaxed">
            {language === 'tr'
              ? 'SAI Agent, bulut ve on-premise altyapılarda çalışabilen, gelişmiş yapay zeka teknolojileri ile donatılmış sanal asistan çözümüdür. Müşteri hizmetlerinden satış süreçlerine, dahili operasyonlardan çok kanallı iletişime kadar geniş bir yelpazede akıllı otomasyon sağlar.'
              : 'SAI Agent is a virtual assistant solution equipped with advanced AI technologies that can operate on both cloud and on-premise infrastructures. It provides intelligent automation across a wide range from customer service to sales processes, internal operations to omnichannel communication.'
            }
          </p>
        </div>

        <div
          onClick={() => navigate('/sai-demos')}
          className="relative mb-16 cursor-pointer group overflow-hidden rounded-2xl border-2 border-cyan-400/30 hover:border-cyan-400 transition-all duration-500"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-blue-950 to-cyan-950" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(6,182,212,0.15),_transparent_60%)]" />
          <div className="absolute top-0 right-0 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl group-hover:bg-cyan-500/20 transition-all duration-700" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl group-hover:bg-blue-500/20 transition-all duration-700" />

          <div className="relative px-8 py-8 md:px-12 md:py-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="relative">
                <div className="w-16 h-16 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/25 group-hover:shadow-cyan-500/40 transition-all duration-500 group-hover:scale-110">
                  <Play className="w-8 h-8 text-white ml-0.5" />
                </div>
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-slate-900 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <span className="text-xs font-bold uppercase tracking-widest text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full border border-cyan-400/20">
                    {language === 'tr' ? 'Canlı Demo' : 'Live Demo'}
                  </span>
                </div>
                <h3 className="text-2xl md:text-3xl font-bold text-white">
                  SAI Demos
                </h3>
                <p className="text-slate-400 text-sm md:text-base mt-1">
                  {language === 'tr'
                    ? 'Yapay zeka sesli asistanlarımızı canlı olarak deneyimleyin'
                    : 'Experience our AI voice assistants live'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-white font-semibold text-lg group-hover:text-cyan-300 transition-colors">
                {language === 'tr' ? 'Demoyu Dene' : 'Try Demo'}
              </span>
              <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center group-hover:bg-cyan-500/30 transition-all duration-300 group-hover:translate-x-1">
                <ArrowRight className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-600 to-cyan-500 rounded-2xl p-12 mb-16 text-white">
          <div className="flex items-start space-x-4">
            <Bot className="w-12 h-12 flex-shrink-0" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {language === 'tr' ? 'Ana Hedef' : 'Main Goal'}
              </h2>
              <p className="text-xl leading-relaxed">
                {language === 'tr'
                  ? 'İşletmelerin müşteri etkileşimlerini ve iç süreçlerini otomatikleştirerek operasyonel verimliliği artırmak. Sesli ve yazılı iletişimde doğal dil işleme yetenekleri ile 7/24 kesintisiz hizmet sunmak. Bulut ve on-premise dağıtım seçenekleri ile esneklik sağlayarak her ölçekteki işletmenin ihtiyaçlarına uygun çözümler sunmak.'
                  : 'Increase operational efficiency by automating business customer interactions and internal processes. Provide 24/7 uninterrupted service with natural language processing capabilities in voice and text communication. Offer solutions suitable for businesses of all sizes by providing flexibility with cloud and on-premise deployment options.'
                }
              </p>
            </div>
          </div>
        </div>

        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-3 text-center">
            {language === 'tr' ? 'Temel Özellikler' : 'Key Features'}
          </h2>
          <p className="text-lg text-slate-600 text-center mb-12 max-w-3xl mx-auto">
            {language === 'tr'
              ? 'Gelişmiş yapay zeka ve çoklu kanal desteği'
              : 'Advanced AI and multi-channel support'}
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-blue-500 transition-all">
              <div className="bg-gradient-to-br from-blue-600 to-cyan-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Sesli Asistan Yetenekleri' : 'Voice Assistant Capabilities'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Mic className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Doğal konuşma tanıma ve sentezleme' : 'Natural speech recognition and synthesis'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Phone className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Otomatik telefon yanıtlama sistemi' : 'Automated phone answering system'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Headphones className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Çok dilli ses desteği (50+ dil)' : 'Multi-lingual voice support (50+ languages)'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-cyan-500 transition-all">
              <div className="bg-gradient-to-br from-cyan-600 to-blue-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Dağıtım Esnekliği' : 'Deployment Flexibility'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Cloud className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Bulut tabanlı dağıtım seçenekleri' : 'Cloud-based deployment options'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Server className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'On-premise kurulum desteği' : 'On-premise installation support'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Shield className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Veri egemenliği ve güvenlik' : 'Data sovereignty and security'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-purple-500 transition-all">
              <div className="bg-gradient-to-br from-purple-600 to-pink-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Çok Kanallı İletişim' : 'Omnichannel Communication'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <MessageSquare className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Web chat ve mesajlaşma platformları' : 'Web chat and messaging platforms'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Phone className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Telefon ve VoIP entegrasyonu' : 'Phone and VoIP integration'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Globe className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Sosyal medya ve e-posta desteği' : 'Social media and email support'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-green-500 transition-all">
              <div className="bg-gradient-to-br from-green-600 to-emerald-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Akıllı Otomasyon' : 'Intelligent Automation'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Brain className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Bağlam farkındalığı ve öğrenme' : 'Context awareness and learning'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Zap className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Otomatik görev yönlendirme' : 'Automatic task routing'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Settings className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Özelleştirilebilir iş akışları' : 'Customizable workflows'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-orange-500 transition-all">
              <div className="bg-gradient-to-br from-orange-600 to-red-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Entegrasyon ve API' : 'Integration and API'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <CheckCircle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'CRM ve ERP sistemleri entegrasyonu' : 'CRM and ERP system integration'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Globe className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'RESTful API ve webhook desteği' : 'RESTful API and webhook support'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Shield className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Güvenli veri senkronizasyonu' : 'Secure data synchronization'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-indigo-500 transition-all">
              <div className="bg-gradient-to-br from-indigo-600 to-purple-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Analitik ve Raporlama' : 'Analytics and Reporting'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Gerçek zamanlı performans metrikleri' : 'Real-time performance metrics'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <TrendingUp className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Konuşma analizi ve içgörüler' : 'Conversation analysis and insights'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Users className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Kullanıcı davranış raporları' : 'User behavior reports'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">
            {language === 'tr' ? 'Kullanım Senaryoları' : 'Use Cases'}
          </h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <Headphones className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Müşteri Hizmetleri Otomasyonu' : 'Customer Service Automation'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? '7/24 müşteri sorularını yanıtlayın, destek taleplerini yönetin ve karmaşık sorunları otomatik olarak ilgili departmanlara yönlendirin. İlk yanıt süresini %90 azaltın ve müşteri memnuniyetini artırın.'
                  : 'Answer customer questions 24/7, manage support requests, and automatically route complex issues to relevant departments. Reduce first response time by 90% and increase customer satisfaction.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-cyan-100 rounded-xl flex items-center justify-center mb-4">
                <Phone className="w-8 h-8 text-cyan-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Telefon Santral Otomasyonu' : 'Phone PBX Automation'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Gelen aramaları akıllıca yönetin, randevu alın, sıkça sorulan soruları yanıtlayın ve gerektiğinde canlı temsilcilere sorunsuz geçiş yapın. Arama hacmini %70 azaltarak operasyon maliyetlerinden tasarruf edin.'
                  : 'Intelligently manage incoming calls, schedule appointments, answer frequently asked questions, and seamlessly transfer to live agents when needed. Save on operational costs by reducing call volume by 70%.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-purple-100 rounded-xl flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Satış ve Potansiyel Müşteri Yönetimi' : 'Sales and Lead Management'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Potansiyel müşterileri otomatik olarak nitelendirin, ürün bilgisi sağlayın ve satış ekibinize nitelikli fırsatlar iletin. Dönüşüm oranlarını %40 artırın ve satış döngüsünü hızlandırın.'
                  : 'Automatically qualify leads, provide product information, and deliver qualified opportunities to your sales team. Increase conversion rates by 40% and accelerate the sales cycle.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-green-100 rounded-xl flex items-center justify-center mb-4">
                <Settings className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Dahili İşlemler ve HR' : 'Internal Operations and HR'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Çalışan sorularını yanıtlayın, izin talepleri alın, onboarding süreçlerini yönetin ve dahili politikalar hakkında bilgi sağlayın. HR ekibinin iş yükünü %60 azaltın.'
                  : 'Answer employee questions, manage leave requests, handle onboarding processes, and provide information about internal policies. Reduce HR team workload by 60%.'
                }
              </p>
            </div>
          </div>
        </div>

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
                {language === 'tr' ? '7/24 Kesintisiz Hizmet' : '24/7 Uninterrupted Service'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Tatil ve mesai saatleri dışında bile müşterilerinize hizmet sunun.'
                  : 'Serve your customers even outside holidays and business hours.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <DollarSign className="w-7 h-7 text-green-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Maliyet Optimizasyonu' : 'Cost Optimization'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Müşteri hizmetleri maliyetlerini %80\'e kadar azaltın.'
                  : 'Reduce customer service costs by up to 80%.'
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
                  ? 'Binlerce eşzamanlı konuşmayı kesintisiz yönetin.'
                  : 'Manage thousands of simultaneous conversations seamlessly.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <Sparkles className="w-7 h-7 text-purple-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Gelişmiş Müşteri Deneyimi' : 'Enhanced Customer Experience'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Anında yanıt ve kişiselleştirilmiş etkileşimler sağlayın.'
                  : 'Provide instant responses and personalized interactions.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-cyan-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-7 h-7 text-cyan-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Veri Güvenliği' : 'Data Security'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'On-premise seçeneği ile tam veri kontrolü ve uyumluluk.'
                  : 'Full data control and compliance with on-premise option.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
                <Award className="w-7 h-7 text-orange-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Sürekli İyileşme' : 'Continuous Improvement'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Makine öğrenmesi ile zamanla daha iyi hizmet sunun.'
                  : 'Provide better service over time with machine learning.'
                }
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-12 mb-8 text-white">
          <div className="flex items-start space-x-4">
            <Bot className="w-12 h-12 flex-shrink-0 text-cyan-400" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {language === 'tr' ? 'Stratejik Etki' : 'Strategic Impact'}
              </h2>
              <p className="text-lg leading-relaxed text-slate-200">
                {language === 'tr'
                  ? 'SAI Agent, modern işletmelerin dijital dönüşüm yolculuğunda kritik bir rol oynar. Müşteri etkileşimlerini otomatikleştirerek insan kaynaklarınızı stratejik görevlere yönlendirebilir, operasyonel maliyetleri düşürebilir ve müşteri memnuniyetini artırabilirsiniz. Bulut ve on-premise dağıtım seçenekleri ile veri egemenliğinizi korurken ölçeklenebilir çözümler sunar. Yapay zeka teknolojilerinin gücünü kullanarak rekabet avantajı elde edin ve işletmenizi geleceğe hazırlayın.'
                  : 'SAI Agent plays a critical role in modern businesses\' digital transformation journey. By automating customer interactions, you can redirect your human resources to strategic tasks, reduce operational costs, and increase customer satisfaction. It offers scalable solutions while maintaining data sovereignty with cloud and on-premise deployment options. Gain competitive advantage by leveraging the power of AI technologies and prepare your business for the future.'
                }
              </p>
            </div>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => navigate('/pricing?product=interview-scheduler')}
            className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
          >
            <Sparkles className="w-5 h-5 mr-2" />
            {language === 'tr' ? 'Fiyatlandırmayı İncele' : 'View Pricing'}
          </button>
        </div>
      </div>
    </div>
  );
}
