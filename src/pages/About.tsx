import { Building2, Users, Target, Award, Lightbulb, Globe, MapPin, Phone, Mail } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export function About() {
  const { language } = useLanguage();

  return (
    <div className="bg-slate-950 min-h-screen">
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0 bg-grid opacity-20"></div>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-sky-500/10 rounded-full blur-3xl"></div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest text-sky-400 bg-sky-400/10 border border-sky-400/20 mb-4">
              {language === 'tr' ? 'Hakkımızda' : 'About Us'}
            </span>
            <h1 className="text-4xl md:text-6xl font-black text-white mb-6 tracking-tight">
              {language === 'tr' ? 'Hakkımızda' : 'About Us'}
            </h1>
            <p className="text-lg text-slate-400 max-w-3xl mx-auto font-light leading-relaxed">
              {language === 'tr'
                ? 'Yapay zeka tabanlı otomasyon çözümleriyle işletmelerin dijital dönüşümünde öncü olmayı hedefliyoruz'
                : 'We aim to be a pioneer in digital transformation of businesses with AI-based automation solutions'
              }
            </p>
          </div>

          <div className="glass rounded-3xl p-8 md:p-10 mb-10">
            <div className="flex items-start space-x-5">
              <div className="w-14 h-14 bg-gradient-to-br from-sky-500 to-cyan-400 rounded-2xl flex items-center justify-center flex-shrink-0">
                <Building2 className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white mb-4">
                  {language === 'tr' ? 'Şirketimiz' : 'Our Company'}
                </h2>
                <div className="text-slate-400 space-y-4 leading-relaxed">
                  <p>
                    {language === 'tr'
                      ? 'SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş., 2020 yılında Mesut Ekinci tarafından Ankara\'da kurulmuştur. Hacettepe Teknokent Bilişim ve İnovasyon Merkezi\'nde faaliyet gösteren şirketimiz, yapay zeka tabanlı ses analizi ve otomasyon çözümleri konusunda uzmanlaşmıştır.'
                      : 'SA Innovation Information Technology Energy Consulting Education Trade Inc. was founded in Ankara in 2020 by Mesut Ekinci. Operating at Hacettepe Teknokent IT and Innovation Center, our company specializes in AI-based voice analysis and automation solutions.'
                    }
                  </p>
                  <p>
                    {language === 'tr'
                      ? 'SAIPATH markası altında geliştirdiğimiz Sanalyzer ve Sata Miner ürünlerimiz, işletmelerin işe alım süreçlerini ve veri toplama operasyonlarını otomatikleştirerek zamandan ve maliyetten tasarruf etmelerini sağlar.'
                      : 'Our Sanalyzer and Sata Miner products developed under the SAIPATH brand enable businesses to save time and costs by automating their recruitment processes and data collection operations.'
                    }
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-sky-600 to-cyan-500 rounded-3xl p-8 md:p-10 mb-10 relative overflow-hidden">
            <div className="absolute inset-0 bg-grid opacity-10"></div>
            <div className="relative flex items-start space-x-5">
              <div className="w-14 h-14 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center flex-shrink-0">
                <Users className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white mb-2">
                  {language === 'tr' ? 'Kurucu' : 'Founder'}
                </h2>
                <h3 className="text-xl font-semibold text-white/90 mb-4">Mesut Ekinci</h3>
                <p className="text-white/80 leading-relaxed">
                  {language === 'tr'
                    ? 'Mesut Ekinci, teknoloji ve inovasyon alanında geniş deneyime sahip bir girişimcidir. 2020 yılında SA İnovasyon\'u kurarak yapay zeka tabanlı çözümler geliştirme vizyonunu hayata geçirmiştir. Ses teknolojileri ve otomasyon alanındaki uzmanlığı ile, şirketin yerel ve global pazarlarda güçlü bir oyuncu olmasını sağlamıştır.'
                    : 'Mesut Ekinci is an entrepreneur with extensive experience in technology and innovation. In 2020, he founded SA Innovation and brought his vision of developing AI-based solutions to life. With his expertise in voice technologies and automation, he has enabled the company to become a strong player in local and global markets.'
                  }
                </p>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-10">
            <div className="glass rounded-2xl p-8 group hover:bg-white/[0.08] transition-all duration-500">
              <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-cyan-400 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-500">
                <Target className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">
                {language === 'tr' ? 'Misyonumuz' : 'Our Mission'}
              </h3>
              <p className="text-slate-400 leading-relaxed text-sm">
                {language === 'tr'
                  ? 'Farklı müşteri segmentlerinde yapay zeka tabanlı otomasyon ve ses analizi konusunda odaklanmış inovatif çözümler sunmak. İşletmelerin dijital dönüşüm yolculuğunda güvenilir teknoloji partneri olmak.'
                  : 'To offer innovative solutions focused on AI-based automation and voice analysis across different customer segments. To be a trusted technology partner in the digital transformation journey of businesses.'
                }
              </p>
            </div>

            <div className="glass rounded-2xl p-8 group hover:bg-white/[0.08] transition-all duration-500">
              <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-500">
                <Globe className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">
                {language === 'tr' ? 'Vizyonumuz' : 'Our Vision'}
              </h3>
              <p className="text-slate-400 leading-relaxed text-sm">
                {language === 'tr'
                  ? 'Yerel ve global pazarlarda ses teknolojileri ve otomasyon çözümleri konusunda güçlü, rekabetçi ve yenilikçi bir soluk olmak. Yapay zeka destekli çözümlerimizle sektöre öncülük etmek.'
                  : 'To be a strong, competitive, and innovative force in voice technologies and automation solutions in local and global markets. To lead the industry with our AI-powered solutions.'
                }
              </p>
            </div>
          </div>

          <div className="mb-10">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-white">
                {language === 'tr' ? 'Değerlerimiz' : 'Our Values'}
              </h2>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="glass rounded-2xl p-6 group hover:bg-white/[0.08] transition-all duration-500 hover:-translate-y-1">
                <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-400 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-500">
                  <Lightbulb className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">
                  {language === 'tr' ? 'İnovasyon' : 'Innovation'}
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  {language === 'tr'
                    ? 'Sürekli yenilik ve gelişim anlayışıyla en güncel teknolojileri kullanarak çözümler üretiyoruz.'
                    : 'We produce solutions using the latest technologies with a continuous innovation and development approach.'
                  }
                </p>
              </div>

              <div className="glass rounded-2xl p-6 group hover:bg-white/[0.08] transition-all duration-500 hover:-translate-y-1">
                <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-500">
                  <Award className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">
                  {language === 'tr' ? 'Kalite' : 'Quality'}
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  {language === 'tr'
                    ? 'Müşteri memnuniyetini ön planda tutarak yüksek kaliteli ve güvenilir ürünler sunuyoruz.'
                    : 'We offer high-quality and reliable products by prioritizing customer satisfaction.'
                  }
                </p>
              </div>

              <div className="glass rounded-2xl p-6 group hover:bg-white/[0.08] transition-all duration-500 hover:-translate-y-1">
                <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-400 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-500">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">
                  {language === 'tr' ? 'Müşteri Odaklılık' : 'Customer Focus'}
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  {language === 'tr'
                    ? 'Müşterilerimizin ihtiyaçlarını anlayarak onlara özel çözümler geliştiriyoruz.'
                    : 'We develop customized solutions by understanding the needs of our customers.'
                  }
                </p>
              </div>
            </div>
          </div>

          <div className="glass rounded-3xl p-8 md:p-10">
            <h2 className="text-2xl font-bold text-white mb-8 text-center">
              {language === 'tr' ? 'Lokasyonumuz' : 'Our Location'}
            </h2>
            <div className="grid md:grid-cols-2 gap-8">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-sky-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-5 h-5 text-sky-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">
                    {language === 'tr' ? 'Merkez Ofis' : 'Head Office'}
                  </h3>
                  <p className="text-slate-400 text-sm leading-relaxed">
                    Hacettepe Teknokent<br />
                    Bilişim ve İnovasyon Merkezi<br />
                    Ankara, Türkiye
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-sky-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5 text-sky-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">
                    {language === 'tr' ? 'İletişim' : 'Contact'}
                  </h3>
                  <p className="text-slate-400 text-sm leading-relaxed">
                    <strong className="text-slate-300">Email:</strong> info@sainovasyon.com<br />
                    <strong className="text-slate-300">{language === 'tr' ? 'Telefon' : 'Phone'}:</strong> +90 553 275 7208
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
