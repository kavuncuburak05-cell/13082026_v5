import { BookOpen, Users, Target, Brain, Award, TrendingUp, Shield, Zap, CheckCircle, Headphones, Briefcase, GraduationCap, PhoneCall, Heart, BarChart3, Clock, DollarSign, ArrowRight, Sparkles, Play, MessageSquare } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';

export function SaiPlayProduct() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const tr = language === 'tr';

  const categories = [
    { icon: Briefcase, label: tr ? 'Satış' : 'Sales', color: 'from-emerald-500 to-teal-400', desc: tr ? 'Müşteri görüşmeleri, itiraz yönetimi, kapanış teknikleri' : 'Client meetings, objection handling, closing techniques' },
    { icon: Headphones, label: tr ? 'Müşteri Hizmetleri' : 'Customer Support', color: 'from-sky-500 to-cyan-400', desc: tr ? 'Şikayet çözümleme, empati, problem çözme' : 'Complaint resolution, empathy, problem solving' },
    { icon: BookOpen, label: tr ? 'Mülakat' : 'Interview', color: 'from-amber-500 to-orange-400', desc: tr ? 'Yetkinlik bazlı mülakatlar, teknik görüşmeler' : 'Competency-based interviews, technical meetings' },
    { icon: GraduationCap, label: tr ? 'Koçluk' : 'Coaching', color: 'from-orange-500 to-red-400', desc: tr ? 'Liderlik geliştirme, performans koçluğu' : 'Leadership development, performance coaching' },
    { icon: PhoneCall, label: tr ? 'Çağrı Merkezi' : 'Call Center', color: 'from-teal-500 to-cyan-400', desc: tr ? 'Çağrı yönetimi, eskalasyon, kalite standartları' : 'Call management, escalation, quality standards' },
    { icon: Target, label: tr ? 'Kalibrasyon' : 'Calibration', color: 'from-cyan-500 to-blue-400', desc: tr ? 'Değerlendirme standardizasyonu, tutarlılık' : 'Evaluation standardization, consistency' },
    { icon: Users, label: tr ? 'İnsan Kaynakları' : 'HR', color: 'from-pink-500 to-rose-400', desc: tr ? 'Oryantasyon, disiplin görüşmeleri, çıkış mülakatları' : 'Onboarding, disciplinary meetings, exit interviews' },
    { icon: Heart, label: tr ? 'Elde Tutma' : 'Retention', color: 'from-red-500 to-orange-400', desc: tr ? 'Müşteri sadakati, kayıp önleme stratejileri' : 'Customer loyalty, churn prevention strategies' },
  ];

  return (
    <div className="py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-slate-900 mb-4">SaiPlay</h1>
          <p className="text-2xl text-slate-600 font-semibold mb-4">
            {tr ? 'Yapay Zeka Destekli Simülasyon ve Eğitim Platformu' : 'AI-Powered Simulation & Training Platform'}
          </p>
          <p className="text-lg text-slate-600 max-w-4xl mx-auto leading-relaxed">
            {tr
              ? 'SaiPlay, gerçekçi yapay zeka simülasyonlarıyla ekibinizin iletişim, satış ve müşteri hizmetleri yetkinliklerini ölçümlenebilir şekilde geliştiren kapsamlı bir eğitim platformudur. Kişiselleştirilmiş senaryolar, anlık geri bildirim ve detaylı analitiklerle çalışan performansını üst seviyeye taşıyın.'
              : 'SaiPlay is a comprehensive training platform that measurably improves your team\'s communication, sales, and customer service competencies through realistic AI simulations. Elevate employee performance with personalized scenarios, instant feedback, and detailed analytics.'}
          </p>
        </div>

        <div className="bg-gradient-to-br from-rose-600 to-orange-500 rounded-2xl p-12 mb-16 text-white">
          <div className="flex items-start space-x-4">
            <Brain className="w-12 h-12 flex-shrink-0" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {tr ? 'Ana Hedef' : 'Main Goal'}
              </h2>
              <p className="text-xl leading-relaxed">
                {tr
                  ? 'Yapay zeka ile güçlendirilmiş interaktif rol yapma simülasyonları aracılığıyla çalışanlarınızın gerçek iş senaryolarında pratik yapmasını sağlamak. Objektif değerlendirme, kişiselleştirilmiş gelişim planları ve sertifika sistemi ile kurumsal eğitim süreçlerini dönüştürmek.'
                  : 'Enable your employees to practice in real business scenarios through interactive role-playing simulations powered by AI. Transform corporate training processes with objective evaluation, personalized development plans, and certification system.'}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-3 text-center">
            {tr ? 'Senaryo Kategorileri' : 'Scenario Categories'}
          </h2>
          <p className="text-lg text-slate-600 text-center mb-12 max-w-3xl mx-auto">
            {tr ? 'Her departman ve yetkinlik alanı için özelleştirilmiş eğitim senaryoları' : 'Customized training scenarios for every department and competency area'}
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat, i) => {
              const Icon = cat.icon;
              return (
                <div key={i} className="bg-white rounded-xl p-5 shadow-lg border-2 border-slate-200 hover:border-rose-400 transition-all hover:shadow-xl group">
                  <div className={`bg-gradient-to-br ${cat.color} rounded-xl p-3 mb-4 w-12 h-12 flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">{cat.label}</h3>
                  <p className="text-sm text-slate-600">{cat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-3 text-center">
            {tr ? 'Temel Özellikler' : 'Key Features'}
          </h2>
          <p className="text-lg text-slate-600 text-center mb-12 max-w-3xl mx-auto">
            {tr ? 'Ekibinizin gelişimini hızlandıran güçlü araçlar' : 'Powerful tools to accelerate your team\'s development'}
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-rose-500 transition-all">
              <div className="bg-gradient-to-br from-rose-600 to-orange-500 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">{tr ? 'Gerçekçi AI Simülasyonları' : 'Realistic AI Simulations'}</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-start space-x-2">
                  <Play className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Sesli ve yazılı interaktif rol yapma' : 'Voice and text-based interactive roleplay'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <MessageSquare className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Doğal konuşma akışı ile gerçekçi müşteri simülasyonu' : 'Realistic customer simulation with natural conversation flow'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Sparkles className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Dinamik zorluk seviyesi adaptasyonu' : 'Dynamic difficulty level adaptation'}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-amber-500 transition-all">
              <div className="bg-gradient-to-br from-amber-500 to-orange-400 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">{tr ? 'Detaylı Performans Analizi' : 'Detailed Performance Analysis'}</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-start space-x-2">
                  <BarChart3 className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Kapsamlı puan kartı ve yetkinlik haritası' : 'Comprehensive scorecard and competency map'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <TrendingUp className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Zaman içinde gelişim takibi ve benchmark' : 'Development tracking over time and benchmarking'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Brain className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'AI destekli kişiselleştirilmiş gelişim önerileri' : 'AI-powered personalized development recommendations'}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border-2 border-slate-200 hover:border-teal-500 transition-all">
              <div className="bg-gradient-to-br from-teal-500 to-cyan-400 rounded-xl p-4 mb-4">
                <h3 className="text-lg font-bold text-white text-center">{tr ? 'Takım ve Yönetim Araçları' : 'Team & Management Tools'}</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-start space-x-2">
                  <Users className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Takım simülasyonları ve grup egzersizleri' : 'Team simulations and group exercises'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Target className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Görev atama ve ilerleme takibi' : 'Task assignment and progress tracking'}</p>
                </div>
                <div className="flex items-start space-x-2">
                  <Award className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{tr ? 'Liderlik tablosu ve sertifika sistemi' : 'Leaderboard and certification system'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">
            {tr ? 'Nasıl Çalışır?' : 'How It Works'}
          </h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-rose-100 rounded-xl flex items-center justify-center mb-4">
                <BookOpen className="w-8 h-8 text-rose-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {tr ? '1. Senaryo Seçimi' : '1. Scenario Selection'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {tr
                  ? 'Senaryo Marketi\'nden hazır şablonları kullanın veya özel senaryolarınızı oluşturun. Zorluk seviyesi, kategori ve hedef yetkinliklere göre filtreleme yapın.'
                  : 'Use ready-made templates from the Scenario Marketplace or create your own custom scenarios. Filter by difficulty level, category, and target competencies.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-amber-100 rounded-xl flex items-center justify-center mb-4">
                <Play className="w-8 h-8 text-amber-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {tr ? '2. Simülasyon Başlatma' : '2. Start Simulation'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {tr
                  ? 'AI ile sesli veya yazılı olarak gerçekçi bir görüşme simülasyonuna başlayın. Yapay zeka, senaryoya uygun doğal tepkiler verir ve duruma göre adapte olur.'
                  : 'Start a realistic conversation simulation with AI via voice or text. The AI provides natural responses appropriate to the scenario and adapts to the situation.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-teal-100 rounded-xl flex items-center justify-center mb-4">
                <BarChart3 className="w-8 h-8 text-teal-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {tr ? '3. Analiz ve Geri Bildirim' : '3. Analysis & Feedback'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {tr
                  ? 'Simülasyon sonrası detaylı performans raporu alın. İletişim becerileri, problem çözme, empati ve profesyonellik gibi alanlarda puanlama ve öneriler.'
                  : 'Receive a detailed performance report after the simulation. Scoring and recommendations in areas such as communication skills, problem solving, empathy, and professionalism.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-14 h-14 bg-sky-100 rounded-xl flex items-center justify-center mb-4">
                <TrendingUp className="w-8 h-8 text-sky-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {tr ? '4. Gelişim Takibi' : '4. Development Tracking'}
              </h3>
              <p className="text-slate-600 leading-relaxed">
                {tr
                  ? 'Zaman içindeki gelişimi takip edin, benchmark karşılaştırmaları yapın ve kişiselleştirilmiş gelişim planları ile hedeflerinize ulaşın. Başarı sertifikaları kazanın.'
                  : 'Track development over time, make benchmark comparisons, and reach your goals with personalized development plans. Earn achievement certificates.'}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-16">
          <h2 className="text-3xl font-bold text-slate-900 mb-8 text-center">
            {tr ? 'Şirketler İçin Faydalar' : 'Benefits for Companies'}
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-rose-100 rounded-lg flex items-center justify-center mb-4">
                <Clock className="w-7 h-7 text-rose-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {tr ? 'Eğitim Süresini Kısaltın' : 'Reduce Training Time'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? '7/24 pratik yapabilme imkanı ile onboarding süresini %60 kısaltın.' : 'Reduce onboarding time by 60% with 24/7 practice opportunities.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-7 h-7 text-emerald-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {tr ? 'Tutarlı Kalite' : 'Consistent Quality'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? 'Standartlaştırılmış eğitim ile tüm ekipte aynı kalite seviyesini sağlayın.' : 'Ensure the same quality level across the entire team with standardized training.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-sky-100 rounded-lg flex items-center justify-center mb-4">
                <TrendingUp className="w-7 h-7 text-sky-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {tr ? 'Ölçülebilir Gelişim' : 'Measurable Growth'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? 'Detaylı analitiklerle her çalışanın gelişimini objektif olarak takip edin.' : 'Objectively track each employee\'s development with detailed analytics.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-amber-100 rounded-lg flex items-center justify-center mb-4">
                <DollarSign className="w-7 h-7 text-amber-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {tr ? 'Maliyet Tasarrufu' : 'Cost Savings'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? 'Geleneksel eğitim maliyetlerini %70\'e kadar düşürün.' : 'Reduce traditional training costs by up to 70%.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center mb-4">
                <Zap className="w-7 h-7 text-teal-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {tr ? 'Risksiz Pratik' : 'Risk-Free Practice'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? 'Gerçek müşterilerle karşılaşmadan önce güvenli ortamda sınırsız pratik.' : 'Unlimited practice in a safe environment before facing real customers.'}
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg border border-slate-200 hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 bg-pink-100 rounded-lg flex items-center justify-center mb-4">
                <Award className="w-7 h-7 text-pink-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {tr ? 'Çalışan Motivasyonu' : 'Employee Motivation'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? 'Gamification, liderlik tablosu ve sertifika sistemi ile motivasyonu artırın.' : 'Increase motivation with gamification, leaderboards, and certification system.'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-12 text-white mb-16">
          <div className="flex items-start space-x-4">
            <Brain className="w-12 h-12 flex-shrink-0 text-rose-400" />
            <div>
              <h2 className="text-3xl font-bold mb-4">
                {tr ? 'Stratejik Etki' : 'Strategic Impact'}
              </h2>
              <p className="text-lg leading-relaxed text-slate-200">
                {tr
                  ? 'SaiPlay, kurumsal eğitim süreçlerini kökten dönüştüren bir platformdur. Yapay zeka destekli simülasyonlarla çalışanlarınızın gerçek senaryolarda pratik yapmasını sağlayarak, öğrenme eğrisini dramatik şekilde hızlandırır. Ölçülebilir sonuçlar, kişiselleştirilmiş gelişim planları ve gamification unsurları ile çalışan bağlılığını ve performansını sürdürülebilir şekilde artırır.'
                  : 'SaiPlay is a platform that fundamentally transforms corporate training processes. By enabling your employees to practice in real scenarios with AI-powered simulations, it dramatically accelerates the learning curve. With measurable results, personalized development plans, and gamification elements, it sustainably increases employee engagement and performance.'}
              </p>
            </div>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => navigate('/pricing?product=saiplay')}
            className="inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-rose-600 to-orange-500 text-white rounded-2xl font-semibold text-lg shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all duration-300"
          >
            {tr ? 'Fiyatları İncele' : 'View Pricing'}
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
