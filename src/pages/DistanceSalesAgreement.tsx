import { FileText, Building2, Globe, CreditCard, Package, ShieldCheck, AlertTriangle, Scale, CheckCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export function DistanceSalesAgreement() {
  const { language } = useLanguage();

  if (language === 'en') {
    return <EnglishContent />;
  }

  return <TurkishContent />;
}

function TurkishContent() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-sky-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 left-0 w-[500px] h-[500px] bg-cyan-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-sky-500 to-cyan-400 rounded-2xl shadow-lg shadow-sky-500/20 mb-6">
            <FileText className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-3">
            Mesafeli Satış Sözleşmesi
          </h1>
          <p className="text-slate-400 text-lg">SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş.</p>
        </div>

        <div className="space-y-6">
          <SectionCard
            icon={<Building2 className="w-5 h-5 text-sky-400" />}
            iconBg="bg-sky-500/15"
            title="1. Taraf Bilgileri"
          >
            <div className="space-y-5 mt-4">
              <div className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-5">
                <h3 className="font-semibold text-white text-sm mb-3">Satıcı</h3>
                <ul className="space-y-2">
                  <InfoRow label="Şirket Ünvanı" value="SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş." />
                  <InfoRow label="Web Sitesi" value="https://saipaths.com" isLink />
                  <InfoRow label="E-posta" value="info@saipaths.org" isEmail />
                </ul>
                <p className="text-slate-400 text-xs mt-3 italic">
                  Bu sözleşmede SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş. &quot;SATICI&quot; olarak anılacaktır.
                </p>
              </div>

              <div className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-5">
                <h3 className="font-semibold text-white text-sm mb-3">Alıcı</h3>
                <p className="text-slate-300 text-sm">
                  Web sitesi üzerinden hizmet satın alan kişi bundan sonra &quot;ALICI&quot; olarak anılacaktır.
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={<FileText className="w-5 h-5 text-emerald-400" />}
            iconBg="bg-emerald-500/15"
            title="2. Sözleşmenin Konusu"
          >
            <p className="text-slate-300 text-sm mt-4 leading-relaxed">
              İşbu sözleşme, ALICI&#39;nın saipaths.com internet sitesi üzerinden elektronik ortamda satın aldığı yazılım,
              otomasyon çözümleri, danışmanlık hizmetleri veya dijital ürünlerin satışı ve kullanımına ilişkin
              tarafların hak ve yükümlülüklerini düzenler.
            </p>
          </SectionCard>

          <SectionCard
            icon={<Package className="w-5 h-5 text-amber-400" />}
            iconBg="bg-amber-500/15"
            title="3. Hizmetin Kapsamı"
          >
            <div className="mt-4">
              <p className="text-slate-300 text-sm mb-3">Saipaths platformu;</p>
              <ul className="space-y-2.5">
                {[
                  'İş süreç otomasyonu',
                  'Yapay zeka destekli operasyon çözümleri',
                  'Yazılım ve danışmanlık hizmetleri',
                  'Dijital otomasyon ürünleri',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                    <span className="text-slate-300 text-sm">{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-slate-400 text-sm mt-4">
                sunmaktadır. Satın alınan hizmetin kapsamı sipariş sırasında kullanıcıya gösterilen bilgiler doğrultusunda belirlenir.
              </p>
            </div>
          </SectionCard>

          <SectionCard
            icon={<CreditCard className="w-5 h-5 text-blue-400" />}
            iconBg="bg-blue-500/15"
            title="4. Ödeme"
          >
            <div className="mt-4">
              <p className="text-slate-300 text-sm mb-3">Ödeme;</p>
              <ul className="space-y-2.5">
                {[
                  'Kredi kartı',
                  'Banka kartı',
                  'Online ödeme sistemleri',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                    <span className="text-slate-300 text-sm">{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-slate-400 text-sm mt-4">
                aracılığıyla yapılabilir. Ödeme işlemi tamamlandıktan sonra hizmet erişimi aktif hale getirilir.
              </p>
            </div>
          </SectionCard>

          <SectionCard
            icon={<Globe className="w-5 h-5 text-teal-400" />}
            iconBg="bg-teal-500/15"
            title="5. Teslimat"
          >
            <div className="mt-4 space-y-2">
              <p className="text-slate-300 text-sm">Satın alınan ürün dijital bir hizmettir.</p>
              <p className="text-slate-300 text-sm">Hizmet erişimi ödeme onayı sonrasında elektronik ortamda sağlanır.</p>
            </div>
          </SectionCard>

          <SectionCard
            icon={<AlertTriangle className="w-5 h-5 text-orange-400" />}
            iconBg="bg-orange-500/15"
            title="6. Cayma Hakkı"
          >
            <div className="mt-4 space-y-4">
              <p className="text-slate-300 text-sm leading-relaxed">
                6502 sayılı Tüketicinin Korunması Hakkında Kanun kapsamında tüketici 14 gün içerisinde cayma hakkına sahiptir.
              </p>
              <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl p-4">
                <p className="text-orange-200/80 text-sm mb-2 font-medium">Ancak;</p>
                <ul className="space-y-2">
                  {[
                    'Dijital içerik',
                    'Anında sunulan hizmet',
                    'Lisans anahtarı verilen yazılımlar',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <AlertTriangle className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-300 text-sm">{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-orange-200/70 text-sm mt-3">için cayma hakkı kullanılamayabilir.</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={<ShieldCheck className="w-5 h-5 text-green-400" />}
            iconBg="bg-green-500/15"
            title="7. Sorumluluklar"
          >
            <div className="mt-4 space-y-4">
              <p className="text-slate-300 text-sm leading-relaxed">
                SATICI, satın alınan hizmeti teknik olarak erişilebilir durumda sunmakla yükümlüdür.
              </p>
              <div className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-5">
                <p className="text-slate-300 text-sm mb-3 font-medium">ALICI ise;</p>
                <ul className="space-y-2.5">
                  {[
                    'Sistemi kötüye kullanmamayı',
                    'Yasa dışı işlem yapmamayı',
                    'Hizmeti lisans kurallarına uygun kullanmayı',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-300 text-sm">{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-slate-400 text-sm mt-3">kabul eder.</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={<Scale className="w-5 h-5 text-cyan-400" />}
            iconBg="bg-cyan-500/15"
            title="8. Uyuşmazlık"
          >
            <div className="mt-4 space-y-2">
              <p className="text-slate-300 text-sm leading-relaxed">
                Uyuşmazlık durumunda Türkiye Cumhuriyeti yasaları geçerlidir.
              </p>
              <p className="text-slate-300 text-sm leading-relaxed">
                Tüketici uyuşmazlıklarında tüketici hakem heyetleri ve tüketici mahkemeleri yetkilidir.
              </p>
            </div>
          </SectionCard>

          <div className="bg-gradient-to-br from-sky-500/15 to-cyan-500/15 border border-sky-500/20 rounded-2xl p-8">
            <div className="flex items-start gap-5">
              <div className="flex-shrink-0 w-14 h-14 bg-sky-500/20 rounded-2xl flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-sky-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white mb-3">9. Yürürlük</h2>
                <p className="text-sky-200/80 text-[15px] leading-relaxed">
                  ALICI, saipaths.com üzerinden hizmet satın aldığında bu sözleşmeyi kabul etmiş sayılır.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EnglishContent() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-sky-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 left-0 w-[500px] h-[500px] bg-cyan-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-sky-500 to-cyan-400 rounded-2xl shadow-lg shadow-sky-500/20 mb-6">
            <FileText className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-3">
            Distance Sales Agreement
          </h1>
          <p className="text-slate-400 text-lg">SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş.</p>
        </div>

        <div className="space-y-6">
          <SectionCard
            icon={<Building2 className="w-5 h-5 text-sky-400" />}
            iconBg="bg-sky-500/15"
            title="1. Party Information"
          >
            <div className="space-y-5 mt-4">
              <div className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-5">
                <h3 className="font-semibold text-white text-sm mb-3">Seller</h3>
                <ul className="space-y-2">
                  <InfoRow label="Company Name" value="SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş." />
                  <InfoRow label="Website" value="https://saipaths.com" isLink />
                  <InfoRow label="Email" value="info@saipaths.org" isEmail />
                </ul>
                <p className="text-slate-400 text-xs mt-3 italic">
                  In this agreement, SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş. shall be referred to as the &quot;SELLER&quot;.
                </p>
              </div>

              <div className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-5">
                <h3 className="font-semibold text-white text-sm mb-3">Buyer</h3>
                <p className="text-slate-300 text-sm">
                  The person who purchases services through the website shall hereinafter be referred to as the &quot;BUYER&quot;.
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={<FileText className="w-5 h-5 text-emerald-400" />}
            iconBg="bg-emerald-500/15"
            title="2. Subject of the Agreement"
          >
            <p className="text-slate-300 text-sm mt-4 leading-relaxed">
              This agreement regulates the rights and obligations of the parties regarding the sale and use of software,
              automation solutions, consultancy services, or digital products purchased electronically by the BUYER
              through the saipaths.com website.
            </p>
          </SectionCard>

          <SectionCard
            icon={<Package className="w-5 h-5 text-amber-400" />}
            iconBg="bg-amber-500/15"
            title="3. Scope of Service"
          >
            <div className="mt-4">
              <p className="text-slate-300 text-sm mb-3">The Saipaths platform provides;</p>
              <ul className="space-y-2.5">
                {[
                  'Business process automation',
                  'AI-powered operational solutions',
                  'Software and consultancy services',
                  'Digital automation products',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                    <span className="text-slate-300 text-sm">{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-slate-400 text-sm mt-4">
                The scope of the purchased service is determined according to the information shown to the user during the order.
              </p>
            </div>
          </SectionCard>

          <SectionCard
            icon={<CreditCard className="w-5 h-5 text-blue-400" />}
            iconBg="bg-blue-500/15"
            title="4. Payment"
          >
            <div className="mt-4">
              <p className="text-slate-300 text-sm mb-3">Payment can be made via;</p>
              <ul className="space-y-2.5">
                {[
                  'Credit card',
                  'Debit card',
                  'Online payment systems',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                    <span className="text-slate-300 text-sm">{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-slate-400 text-sm mt-4">
                Service access is activated after the payment process is completed.
              </p>
            </div>
          </SectionCard>

          <SectionCard
            icon={<Globe className="w-5 h-5 text-teal-400" />}
            iconBg="bg-teal-500/15"
            title="5. Delivery"
          >
            <div className="mt-4 space-y-2">
              <p className="text-slate-300 text-sm">The purchased product is a digital service.</p>
              <p className="text-slate-300 text-sm">Service access is provided electronically after payment confirmation.</p>
            </div>
          </SectionCard>

          <SectionCard
            icon={<AlertTriangle className="w-5 h-5 text-orange-400" />}
            iconBg="bg-orange-500/15"
            title="6. Right of Withdrawal"
          >
            <div className="mt-4 space-y-4">
              <p className="text-slate-300 text-sm leading-relaxed">
                Under Consumer Protection Law No. 6502, the consumer has the right of withdrawal within 14 days.
              </p>
              <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl p-4">
                <p className="text-orange-200/80 text-sm mb-2 font-medium">However;</p>
                <ul className="space-y-2">
                  {[
                    'Digital content',
                    'Instantly delivered services',
                    'Software with license keys',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <AlertTriangle className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-300 text-sm">{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-orange-200/70 text-sm mt-3">may not be eligible for the right of withdrawal.</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={<ShieldCheck className="w-5 h-5 text-green-400" />}
            iconBg="bg-green-500/15"
            title="7. Responsibilities"
          >
            <div className="mt-4 space-y-4">
              <p className="text-slate-300 text-sm leading-relaxed">
                The SELLER is obligated to provide the purchased service in a technically accessible state.
              </p>
              <div className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-5">
                <p className="text-slate-300 text-sm mb-3 font-medium">The BUYER agrees to;</p>
                <ul className="space-y-2.5">
                  {[
                    'Not misuse the system',
                    'Not engage in illegal transactions',
                    'Use the service in accordance with license rules',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-300 text-sm">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            icon={<Scale className="w-5 h-5 text-cyan-400" />}
            iconBg="bg-cyan-500/15"
            title="8. Disputes"
          >
            <div className="mt-4 space-y-2">
              <p className="text-slate-300 text-sm leading-relaxed">
                In case of disputes, the laws of the Republic of Turkey shall apply.
              </p>
              <p className="text-slate-300 text-sm leading-relaxed">
                Consumer arbitration committees and consumer courts are authorized for consumer disputes.
              </p>
            </div>
          </SectionCard>

          <div className="bg-gradient-to-br from-sky-500/15 to-cyan-500/15 border border-sky-500/20 rounded-2xl p-8">
            <div className="flex items-start gap-5">
              <div className="flex-shrink-0 w-14 h-14 bg-sky-500/20 rounded-2xl flex items-center justify-center">
                <CheckCircle className="w-7 h-7 text-sky-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white mb-3">9. Effective Date</h2>
                <p className="text-sky-200/80 text-[15px] leading-relaxed">
                  The BUYER is deemed to have accepted this agreement when purchasing services through saipaths.com.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionCard({
  icon,
  iconBg,
  title,
  children,
}: {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6 sm:p-8 hover:border-slate-600/50 transition-colors">
      <div className="flex items-start gap-4">
        <div className={`w-10 h-10 ${iconBg} rounded-xl flex items-center justify-center flex-shrink-0`}>
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-semibold text-white mb-1">{title}</h2>
        </div>
      </div>
      <div className="ml-14">{children}</div>
    </div>
  );
}

function InfoRow({ label, value, isLink, isEmail }: { label: string; value: string; isLink?: boolean; isEmail?: boolean }) {
  return (
    <li className="flex items-start gap-2">
      <span className="text-slate-500 text-sm min-w-[120px]">{label}:</span>
      {isLink ? (
        <a href={value} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:text-sky-300 transition-colors text-sm">
          {value}
        </a>
      ) : isEmail ? (
        <a href={`mailto:${value}`} className="text-sky-400 hover:text-sky-300 transition-colors text-sm">
          {value}
        </a>
      ) : (
        <span className="text-slate-300 text-sm">{value}</span>
      )}
    </li>
  );
}
