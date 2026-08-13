import { Mic, MessageSquare, TrendingUp, BarChart3, Brain, Users, Shield, Zap, Target, Globe, CheckCircle, Clock, DollarSign, Award, Sparkles, Headphones, ThumbsUp, AlertCircle, FileText, Database, LineChart, PieChart, Activity } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';

export function Saliytcs() {
  const { language } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-slate-900 mb-4">Saliytcs</h1>
          <p className="text-2xl text-slate-600 font-semibold mb-4">
            {language === 'tr'
              ? 'Kapsamlı Konuşma ve Metin Analitiği Platformu'
              : 'Comprehensive Speech and Text Analytics Platform'}
          </p>
          <p className="text-lg text-slate-600 max-w-4xl mx-auto leading-relaxed">
            {language === 'tr'
              ? 'Saliytcs, sesli ve yazılı tüm müşteri etkileşimlerini analiz eden gelişmiş yapay zeka platformudur. Çağrı merkezi konuşmalarından sosyal medya içeriklerine, e-posta iletişiminden canlı sohbet kayıtlarına kadar tüm kanalları tek bir platformda analiz eder. Duygu analizi, trend belirleme ve öngörücü içgörüler ile işletmenizin müşteri deneyimini optimize edin.'
              : 'Saliytcs is an advanced AI platform that analyzes all voice and text customer interactions. It analyzes all channels in one platform from call center conversations to social media content, email communications to live chat logs. Optimize your business customer experience with sentiment analysis, trend identification, and predictive insights.'
            }
          </p>
        </div>

        <div className="bg-gradient-to-br from-purple-600 to-pink-500 rounded-2xl p-12 mb-16 text-white">
          <div className="flex items-start space-x-4">
            <Brain className="w-12 h-12 flex-shrink-0" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {language === 'tr' ? 'Ana Hedef' : 'Main Goal'}
              </h2>
              <p className="text-xl leading-relaxed">
                {language === 'tr'
                  ? 'Tüm müşteri etkileşim kanallarından gelen ses ve metin verilerini analiz ederek derin içgörüler elde etmek. Duygu analizi, anahtar kelime tespiti, trend analizi ve öngörücü analitiği ile müşteri deneyimini iyileştirmek, operasyonel verimliliği artırmak ve stratejik kararları veri odaklı almayı sağlamak. Sosyal medya, müşteri hizmetleri, satış görüşmeleri ve tüm dijital kanalları tek bir platformda birleştirerek 360 derece müşteri görünümü sunmak.'
                  : 'Gain deep insights by analyzing voice and text data from all customer interaction channels. Improve customer experience, increase operational efficiency, and enable data-driven strategic decisions with sentiment analysis, keyword detection, trend analysis, and predictive analytics. Provide a 360-degree customer view by unifying social media, customer service, sales conversations, and all digital channels in one platform.'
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
              ? 'Çok kanallı analitik ve yapay zeka destekli içgörüler'
              : 'Multi-channel analytics and AI-powered insights'}
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-purple-500 transition-all">
              <div className="bg-gradient-to-br from-purple-600 to-pink-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Konuşma Analitiği' : 'Speech Analytics'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Mic className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Otomatik konuşma-metin dönüşümü' : 'Automatic speech-to-text conversion'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Headphones className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Çağrı merkezi kayıtları analizi' : 'Call center recording analysis'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Activity className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Konuşma kalitesi ve ses tonu analizi' : 'Speech quality and tone analysis'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-blue-500 transition-all">
              <div className="bg-gradient-to-br from-blue-600 to-cyan-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Metin Analitiği' : 'Text Analytics'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <MessageSquare className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'E-posta, sohbet ve mesaj analizi' : 'Email, chat, and message analysis'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <FileText className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Doküman ve form analizi' : 'Document and form analysis'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Çok dilli içerik analizi (50+ dil)' : 'Multi-lingual content analysis (50+ languages)'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-green-500 transition-all">
              <div className="bg-gradient-to-br from-green-600 to-emerald-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Sosyal Medya Analizi' : 'Social Media Analysis'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <Users className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Tüm sosyal platformları izleme' : 'Monitor all social platforms'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <TrendingUp className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Marka bahsetme ve etkileşim analizi' : 'Brand mention and engagement analysis'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <AlertCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Kriz ve itibar yönetimi' : 'Crisis and reputation management'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-cyan-500 transition-all">
              <div className="bg-gradient-to-br from-cyan-600 to-blue-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Duygu ve Niyet Analizi' : 'Sentiment and Intent Analysis'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <ThumbsUp className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Gerçek zamanlı duygu tespiti' : 'Real-time sentiment detection'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Target className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Müşteri niyet ve amaç belirleme' : 'Customer intent and purpose identification'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Brain className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Bağlamsal anlama ve yorumlama' : 'Contextual understanding and interpretation'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-orange-500 transition-all">
              <div className="bg-gradient-to-br from-orange-600 to-red-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Trend ve Öngörü' : 'Trends and Predictions'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <LineChart className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Trend belirleme ve öngörü' : 'Trend identification and forecasting'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <TrendingUp className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Öngörücü müşteri davranış analizi' : 'Predictive customer behavior analysis'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <AlertCircle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Erken uyarı ve risk tespiti' : 'Early warning and risk detection'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-indigo-500 transition-all">
              <div className="bg-gradient-to-br from-indigo-600 to-purple-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">
                  {language === 'tr' ? 'Görselleştirme ve Raporlama' : 'Visualization and Reporting'}
                </h3>
              </div>
              <div className="space-y-3 mb-4">
                <div className="flex items-start space-x-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'İnteraktif dashboard ve grafikler' : 'Interactive dashboards and charts'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <PieChart className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Özelleştirilebilir raporlar' : 'Customizable reports'}
                  </p>
                </div>
                <div className="flex items-start space-x-2">
                  <Database className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">
                    {language === 'tr' ? 'Otomatik rapor oluşturma ve dağıtım' : 'Automatic report generation and distribution'}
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
              <div className="w-14 h-14 bg-purple-100 rounded-xl flex items-center justify-center mb-4">
                <Headphones className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Çağrı Merkezi Optimizasyonu' : 'Call Center Optimization'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Tüm müşteri görüşmelerini otomatik olarak analiz edin. Temsilci performansını ölçün, müşteri memnuniyetsizliği anlarını tespit edin ve eğitim ihtiyaçlarını belirleyin. Kalite güvence süreçlerini %90 hızlandırın.'
                  : 'Automatically analyze all customer conversations. Measure agent performance, detect customer dissatisfaction moments, and identify training needs. Accelerate quality assurance processes by 90%.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Sosyal Medya İzleme' : 'Social Media Monitoring'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Markanız hakkında sosyal medyada ne konuşulduğunu gerçek zamanlı takip edin. Viral trendleri erkenden yakalayın, krizleri önleyin ve müşteri geri bildirimlerini anında analiz edin. Marka itibarınızı koruyun.'
                  : 'Track what is being said about your brand on social media in real-time. Catch viral trends early, prevent crises, and analyze customer feedback instantly. Protect your brand reputation.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-green-100 rounded-xl flex items-center justify-center mb-4">
                <Target className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Müşteri Deneyimi Yönetimi' : 'Customer Experience Management'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Tüm müşteri temas noktalarından gelen geri bildirimleri birleştirin. Müşteri yolculuğundaki sorunlu noktaları tespit edin ve iyileştirme fırsatlarını belirleyin. NPS skorlarını %40 artırın.'
                  : 'Consolidate feedback from all customer touchpoints. Identify problem points in the customer journey and determine improvement opportunities. Increase NPS scores by 40%.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-cyan-100 rounded-xl flex items-center justify-center mb-4">
                <Shield className="w-8 h-8 text-cyan-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Uyumluluk ve Risk Yönetimi' : 'Compliance and Risk Management'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Yasal düzenlemelere uygunluğu otomatik kontrol edin. Risk taşıyan konuşmaları tespit edin, hassas bilgi paylaşımlarını belirleyin ve şirket politikalarına uygunluğu sağlayın.'
                  : 'Automatically check compliance with legal regulations. Detect risky conversations, identify sensitive information sharing, and ensure compliance with company policies.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-orange-100 rounded-xl flex items-center justify-center mb-4">
                <BarChart3 className="w-8 h-8 text-orange-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Pazar ve Rekabet Analizi' : 'Market and Competitive Analysis'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Rakipleriniz hakkında sosyal medyada konuşulanları analiz edin. Pazar trendlerini takip edin, müşteri beklentilerindeki değişimleri öngörün ve stratejik kararlarınızı veriye dayandırın.'
                  : 'Analyze social media discussions about your competitors. Track market trends, anticipate changes in customer expectations, and base your strategic decisions on data.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-indigo-100 rounded-xl flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-indigo-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {language === 'tr' ? 'Ürün ve Hizmet Geliştirme' : 'Product and Service Development'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {language === 'tr'
                  ? 'Müşteri geri bildirimlerinden ürün geliştirme içgörüleri çıkarın. En çok talep edilen özellikleri belirleyin, sorunlu alanları tespit edin ve yeni ürün fikirleri keşfedin.'
                  : 'Extract product development insights from customer feedback. Identify most requested features, detect problem areas, and discover new product ideas.'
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
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                <Brain className="w-7 h-7 text-purple-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Derin Müşteri İçgörüleri' : 'Deep Customer Insights'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Tüm kanallardan gelen verileri birleştirerek 360 derece müşteri görünümü elde edin.'
                  : 'Gain 360-degree customer view by consolidating data from all channels.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <TrendingUp className="w-7 h-7 text-green-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Müşteri Memnuniyeti Artışı' : 'Increased Customer Satisfaction'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Sorunları proaktif tespit ederek müşteri memnuniyetini %50\'ye kadar artırın.'
                  : 'Increase customer satisfaction by up to 50% by proactively detecting issues.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <Clock className="w-7 h-7 text-blue-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Hızlı Karar Verme' : 'Fast Decision Making'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Gerçek zamanlı içgörüler ile stratejik kararları anında alın.'
                  : 'Make strategic decisions instantly with real-time insights.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-cyan-100 rounded-lg flex items-center justify-center mb-4">
                <DollarSign className="w-7 h-7 text-cyan-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Operasyonel Verimlilik' : 'Operational Efficiency'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Manuel analiz süreçlerini otomatikleştirerek %80 zaman tasarrufu sağlayın.'
                  : 'Save 80% time by automating manual analysis processes.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-7 h-7 text-orange-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Risk Azaltma' : 'Risk Reduction'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Uyumluluk sorunlarını ve riskleri erken tespit ederek cezalardan kaçının.'
                  : 'Avoid penalties by detecting compliance issues and risks early.'
                }
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-4">
                <Award className="w-7 h-7 text-indigo-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {language === 'tr' ? 'Rekabet Avantajı' : 'Competitive Advantage'}
              </h3>
              <p className="text-slate-600 text-sm">
                {language === 'tr'
                  ? 'Pazar trendlerini rakiplerinizden önce yakalayarak öne geçin.'
                  : 'Get ahead by catching market trends before your competitors.'
                }
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-12 mb-8 text-white">
          <div className="flex items-start space-x-4">
            <BarChart3 className="w-12 h-12 flex-shrink-0 text-purple-400" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {language === 'tr' ? 'Stratejik Etki' : 'Strategic Impact'}
              </h2>
              <p className="text-lg leading-relaxed text-slate-200">
                {language === 'tr'
                  ? 'Saliytcs, modern işletmelerin müşteri odaklı stratejiler geliştirmesini sağlayan kritik bir araçtır. Sesli ve yazılı tüm müşteri etkileşimlerini analiz ederek, işletmenizin gerçek zamanlı pazar nabzını tutmasını sağlar. Duygu analizi ile müşteri memnuniyetini ölçer, trend analizi ile gelecekteki talepleri öngörür ve öngörücü analitiği ile riskleri erkenden tespit eder. Sosyal medyadan çağrı merkezine, e-postadan canlı sohbete kadar tüm kanalları birleştirerek tam bir müşteri görünümü sunar. Veri odaklı kararlar alarak müşteri deneyimini optimize edin, operasyonel verimliliği artırın ve sürdürülebilir rekabet avantajı elde edin.'
                  : 'Saliytcs is a critical tool that enables modern businesses to develop customer-centric strategies. By analyzing all voice and text customer interactions, it enables your business to keep a real-time pulse on the market. It measures customer satisfaction with sentiment analysis, predicts future demands with trend analysis, and detects risks early with predictive analytics. It provides a complete customer view by unifying all channels from social media to call center, email to live chat. Optimize customer experience, increase operational efficiency, and gain sustainable competitive advantage by making data-driven decisions.'
                }
              </p>
            </div>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => navigate('/pricing?product=saliytcs')}
            className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
          >
            <Sparkles className="w-5 h-5 mr-2" />
            {language === 'tr' ? 'Fiyatlandırmayı İncele' : 'View Pricing'}
          </button>
        </div>
      </div>
    </div>
  );
}
