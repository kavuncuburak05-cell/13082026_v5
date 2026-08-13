import { Shield, CheckCircle, Clock, HelpCircle, AlertCircle, Mail, FileText, XCircle } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export function RefundPolicy() {
  const { language } = useLanguage();

  const content = {
    tr: {
      title: 'Para İade Politikası',
      subtitle: 'iyzico ödeme altyapısı ile güvenli iade politikası',
      lastUpdated: 'Son Güncelleme: 10 Mart 2026',
      guarantee: {
        title: '14 Gün Para İade Garantisi',
        description: 'Satın alma tarihinden itibaren 14 gün içinde, hizmetimizden memnun kalmazsanız iade talebinde bulunabilirsiniz. İadeler SAIPATH ekibi tarafından vaka bazında değerlendirilir ve onaylanır.',
      },
      important: {
        title: 'Önemli Bilgilendirme',
        items: [
          'Tüm ödemeler iyzico ödeme altyapısı aracılığıyla güvenli bir şekilde işlenir',
          'İade talepleri SAIPATH ekibi tarafından incelenir ve vaka bazında değerlendirilir',
          'Bu politika tüketici haklarınızı etkilemez',
          'Ürün tanımına uymayan, hatalı veya amacına uygun olmayan hizmetler için yasal haklarınız korunur',
        ],
      },
      eligibility: {
        title: 'İade Uygunluğu',
        description: 'Aşağıdaki koşulları karşılayan müşteriler iade talebinde bulunabilir:',
        conditions: [
          'Satın alma tarihinden itibaren 14 gün içinde talep yapılması',
          'Ücretli paketlerden birine abone olunması (Free paket iade kapsamı dışıdır)',
          'İade talebinin resmi kanallar üzerinden yapılması',
          'Geçerli sipariş numarası ve ödeme kanıtı olması',
        ],
      },
      notEligible: {
        title: 'İade Kapsamı Dışında Kalanlar',
        items: [
          'Ücretsiz (Free) paket kullanımları',
          '14 günlük süre aşıldıktan sonraki talepler',
          'Hizmet şartlarını ihlal eden kullanıcılar',
          'Sahte veya hileli işlemlerde bulunan hesaplar',
          'İade kötüye kullanımı tespit edilen hesaplar',
          'Manipülatif davranış tespit edilen hesaplar',
        ],
      },
      fraudProtection: {
        title: 'Dolandırıcılık Koruması',
        description: 'SAIPATH aşağıdaki durumlarda iade talebini reddedebilir:',
        items: [
          'Dolandırıcılık kanıtı tespit edilmesi',
          'İade sisteminin kötüye kullanılması',
          'Manipülatif davranış sergilenmesi',
          'Sahte bilgi veya belge sunulması',
          'Aynı hesaptan tekrarlı iade talepleri',
        ],
      },
      process: {
        title: 'İade Süreci',
        description: 'İade talebiniz şu adımlarla işleme alınır:',
        steps: [
          { title: '1. İade Talebinde Bulunun', description: 'info@sainovasyon.com adresine sipariş numaranızla birlikte e-posta gönderin.' },
          { title: '2. Talep İncelemesi', description: 'SAIPATH ekibi talebinizi 2-3 iş günü içinde inceler. Uygunluk ve dolandırıcılık kontrolleri yapılır.' },
          { title: '3. Karar Bildirimi', description: 'İade kararı e-posta ile bildirilir. Onaylanan talepler işleme alınır, reddedilenler gerekçesiyle birlikte açıklanır.' },
          { title: '4. İade İşlemi', description: 'Onaylanan iadeler, iyzico aracılığıyla ödeme yönteminize 5-10 iş günü içinde aktarılır.' },
        ],
      },
      timeline: {
        title: 'İade Süresi',
        description: 'İade işlemi onaylandıktan sonra ödeme yönteminize göre:',
        items: ['Kredi kartı ödemeleri: 5-10 iş günü', 'Banka kartı (debit): 7-14 iş günü'],
        note: 'İade süresi iyzico ve bankanıza bağlı olarak değişiklik gösterebilir. Teknik sorunlar nedeniyle gecikme yaşanması durumunda bilgilendirileceksiniz.',
      },
      technicalIssues: {
        title: 'Teknik Sorunlar',
        description: 'Teknik problemler hizmetin teslimatını engellerse veya makul olmayan gecikmelere neden olursa:',
        items: ['Ürünün değiştirilmesi', 'Ödenen ücretin iadesi', 'Karar SAIPATH tarafından belirlenir'],
      },
      partial: {
        title: 'Kısmi İade',
        description: 'Belirli durumlarda oransal iade yapılabilir:',
        items: [
          'Yıllık aboneliklerde kullanılmamış süre oranında iade',
          'Hizmet kullanım miktarına göre hesaplama',
          'Minimum kullanım ücretleri düşülerek hesaplama',
          'SAIPATH tarafından değerlendirilerek belirlenir',
        ],
      },
      consumerRights: {
        title: 'Tüketici Hakları',
        description: 'Türkiye tüketici koruma yasaları kapsamında:',
        items: [
          'Tanımına uymayan ürünler için tam iade hakkı',
          'Hatalı veya kusurlu hizmetler için telafi',
          'Amacına uygun olmayan hizmetler için iptal',
          'Mesafeli satış sözleşmesi cayma hakkı (14 gün)',
          '6502 sayılı Tüketicinin Korunması Hakkında Kanun hakları',
        ],
      },
      contact: {
        title: 'İletişim ve Destek',
        description: 'İade ile ilgili sorularınız için:',
        channels: [{ title: 'SAIPATH Destek', email: 'info@sainovasyon.com', description: '24 saat içinde yanıt veriyoruz' }],
      },
      notes: {
        title: 'Önemli Notlar',
        items: [
          'Bu iade politikası iyzico ödeme altyapısı ve Türkiye tüketici mevzuatı ile uyumludur',
          'İade politikamız bildirim yapılarak değişiklik gösterebilir',
          'İade işlemi aboneliğinizin otomatik olarak iptal edilmesine neden olur',
          'İade sonrasında hesabınıza erişim kısıtlanacaktır',
          'Veri dışa aktarma özelliği ile verilerinizi yedekleyebilirsiniz',
          'Yasal tüketici haklarınız her zaman korunmaktadır',
        ],
      },
      disclaimer: {
        title: 'Yasal Uyarı',
        text: 'SAIPATH, SA İnovasyon Bilişim Enerji Danışmanlık Eğitim Ticaret A.Ş. markasıdır. Tüm ödemeler iyzico ödeme altyapısı aracılığıyla güvenli bir şekilde işlenir. Bu iade politikası yerel tüketici koruma yasalarına uygun olarak uygulanır.',
      },
    },
    en: {
      title: 'Refund Policy',
      subtitle: 'Secure refund policy powered by iyzico payment infrastructure',
      lastUpdated: 'Last Updated: March 10, 2026',
      guarantee: {
        title: '14-Day Money-Back Guarantee',
        description: "If you're not satisfied with our service within 14 days of purchase, you may request a refund. Refunds are evaluated on a case-by-case basis and approved by the SAIPATH team.",
      },
      important: {
        title: 'Important Information',
        items: [
          'All payments are securely processed through iyzico payment infrastructure',
          'Refund requests are reviewed by the SAIPATH team and evaluated case-by-case',
          'This policy does not affect your consumer rights',
          'Your legal rights regarding products that are not as described, faulty, or not fit for purpose are protected',
        ],
      },
      eligibility: {
        title: 'Refund Eligibility',
        description: 'Customers meeting the following conditions may request a refund:',
        conditions: [
          'Request made within 14 days of purchase date',
          'Subscription to a paid plan (Free plan excluded from refunds)',
          'Request submitted through official channels',
          'Valid order number and proof of payment',
        ],
      },
      notEligible: {
        title: 'Not Eligible for Refund',
        items: [
          'Free plan usage',
          'Requests made after the 14-day period',
          'Users violating terms of service',
          'Accounts engaged in fraudulent or fake transactions',
          'Accounts with detected refund abuse',
          'Accounts exhibiting manipulative behavior',
        ],
      },
      fraudProtection: {
        title: 'Fraud Protection',
        description: 'SAIPATH may refuse refund requests in the following cases:',
        items: [
          'Evidence of fraud detected',
          'Abuse of refund system',
          'Manipulative behavior exhibited',
          'Submission of fake information or documents',
          'Repeated refund requests from same account',
        ],
      },
      process: {
        title: 'Refund Process',
        description: 'Your refund request will be processed as follows:',
        steps: [
          { title: '1. Submit Refund Request', description: 'Email info@sainovasyon.com with your order number.' },
          { title: '2. Request Review', description: 'The SAIPATH team reviews your request within 2-3 business days. Eligibility and fraud checks are performed.' },
          { title: '3. Decision Notification', description: 'Refund decision is communicated via email. Approved requests are processed, rejected ones are explained with reasons.' },
          { title: '4. Refund Processing', description: 'Approved refunds are transferred to your payment method via iyzico within 5-10 business days.' },
        ],
      },
      timeline: {
        title: 'Refund Timeline',
        description: 'After refund approval, based on your payment method:',
        items: ['Credit card payments: 5-10 business days', 'Debit card: 7-14 business days'],
        note: 'Refund time may vary depending on iyzico and your bank. You will be notified in case of delays due to technical issues.',
      },
      technicalIssues: {
        title: 'Technical Issues',
        description: 'If technical problems prevent or unreasonably delay service delivery:',
        items: ['Product replacement', 'Refund of price paid', 'Decision determined by SAIPATH'],
      },
      partial: {
        title: 'Partial Refund',
        description: 'Proportional refunds may be issued in certain cases:',
        items: [
          'Unused period refund for annual subscriptions',
          'Calculation based on service usage amount',
          'Calculation after deducting minimum usage fees',
          'Determined by SAIPATH evaluation',
        ],
      },
      consumerRights: {
        title: 'Consumer Rights',
        description: 'Under Turkish consumer protection laws:',
        items: [
          'Full refund right for products not as described',
          'Compensation for faulty or defective services',
          'Cancellation for services not fit for purpose',
          'Distance sales contract withdrawal right (14 days)',
          'Rights under Consumer Protection Law No. 6502',
        ],
      },
      contact: {
        title: 'Contact and Support',
        description: 'For questions about refunds:',
        channels: [{ title: 'SAIPATH Support', email: 'info@sainovasyon.com', description: 'We respond within 24 hours' }],
      },
      notes: {
        title: 'Important Notes',
        items: [
          'This refund policy complies with iyzico payment infrastructure and Turkish consumer legislation',
          'Our refund policy may change with notification',
          'Refund processing will automatically cancel your subscription',
          'Access to your account will be restricted after refund',
          'You can backup your data using the data export feature',
          'Your legal consumer rights are always protected',
        ],
      },
      disclaimer: {
        title: 'Legal Disclaimer',
        text: 'SAIPATH is a trademark of SA Inovasyon Bilisim Enerji Danismanlik Egitim Ticaret A.S. All payments are securely processed through iyzico payment infrastructure. This refund policy is applied in accordance with local consumer protection laws.',
      },
    },
  };

  const t = content[language];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-1/3 w-[600px] h-[600px] bg-green-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 left-0 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-400 rounded-2xl shadow-lg shadow-green-500/20 mb-6">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-3">{t.title}</h1>
          <p className="text-slate-400 text-lg mb-2">{t.subtitle}</p>
          <p className="text-slate-500 text-sm">{t.lastUpdated}</p>
        </div>

        <div className="bg-gradient-to-br from-green-500/15 to-emerald-500/15 border border-green-500/20 rounded-2xl p-8 mb-8">
          <div className="flex items-start gap-5">
            <div className="flex-shrink-0 w-14 h-14 bg-green-500/20 rounded-2xl flex items-center justify-center">
              <CheckCircle className="w-7 h-7 text-green-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white mb-3">{t.guarantee.title}</h2>
              <p className="text-green-200/80 text-[15px] leading-relaxed">{t.guarantee.description}</p>
            </div>
          </div>
        </div>

        <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-6 mb-8">
          <div className="flex items-start gap-4">
            <AlertCircle className="w-6 h-6 text-blue-400 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg font-semibold text-white mb-3">{t.important.title}</h3>
              <ul className="space-y-2">
                {t.important.items.map((item, index) => (
                  <li key={index} className="flex items-start gap-2.5">
                    <CheckCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                    <span className="text-slate-300 text-sm">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <SectionCard
            icon={<CheckCircle className="w-5 h-5 text-green-400" />}
            iconBg="bg-green-500/15"
            title={t.eligibility.title}
            description={t.eligibility.description}
          >
            <ul className="space-y-2.5 mt-4">
              {t.eligibility.conditions.map((c, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{c}</span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard
            icon={<XCircle className="w-5 h-5 text-red-400" />}
            iconBg="bg-red-500/15"
            title={t.notEligible.title}
          >
            <ul className="space-y-2.5 mt-4">
              {t.notEligible.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <XCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 sm:p-8">
            <div className="flex items-start gap-4 mb-5">
              <div className="w-10 h-10 bg-red-500/15 rounded-xl flex items-center justify-center flex-shrink-0">
                <Shield className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white mb-2">{t.fraudProtection.title}</h2>
                <p className="text-slate-400 text-sm">{t.fraudProtection.description}</p>
              </div>
            </div>
            <ul className="space-y-2.5 ml-14">
              {t.fraudProtection.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <SectionCard
            icon={<Clock className="w-5 h-5 text-emerald-400" />}
            iconBg="bg-emerald-500/15"
            title={t.process.title}
            description={t.process.description}
          >
            <div className="grid sm:grid-cols-2 gap-4 mt-5">
              {t.process.steps.map((step, i) => (
                <div key={i} className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-4 hover:border-emerald-500/30 transition-colors">
                  <h3 className="font-semibold text-white text-sm mb-1.5">{step.title}</h3>
                  <p className="text-slate-400 text-xs leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            icon={<Clock className="w-5 h-5 text-amber-400" />}
            iconBg="bg-amber-500/15"
            title={t.timeline.title}
            description={t.timeline.description}
          >
            <ul className="space-y-2.5 mt-4 mb-4">
              {t.timeline.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{item}</span>
                </li>
              ))}
            </ul>
            <div className="bg-amber-500/10 border-l-2 border-amber-400/50 p-3 rounded-r-lg">
              <p className="text-amber-200/70 text-xs">{t.timeline.note}</p>
            </div>
          </SectionCard>

          <SectionCard
            icon={<HelpCircle className="w-5 h-5 text-orange-400" />}
            iconBg="bg-orange-500/15"
            title={t.technicalIssues.title}
            description={t.technicalIssues.description}
          >
            <ul className="space-y-2.5 mt-4">
              {t.technicalIssues.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard
            icon={<HelpCircle className="w-5 h-5 text-cyan-400" />}
            iconBg="bg-cyan-500/15"
            title={t.partial.title}
            description={t.partial.description}
          >
            <ul className="space-y-2.5 mt-4">
              {t.partial.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-6 sm:p-8">
            <div className="flex items-start gap-4 mb-5">
              <div className="w-10 h-10 bg-green-500/15 rounded-xl flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white mb-2">{t.consumerRights.title}</h2>
                <p className="text-slate-400 text-sm">{t.consumerRights.description}</p>
              </div>
            </div>
            <ul className="space-y-2.5 ml-14">
              {t.consumerRights.items.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-gradient-to-br from-slate-800 to-slate-800/50 border border-slate-700/50 rounded-2xl p-6 sm:p-8">
            <div className="flex items-start gap-4 mb-5">
              <div className="w-10 h-10 bg-slate-700/50 rounded-xl flex items-center justify-center flex-shrink-0">
                <Mail className="w-5 h-5 text-slate-300" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white mb-2">{t.contact.title}</h2>
                <p className="text-slate-400 text-sm mb-4">{t.contact.description}</p>
                {t.contact.channels.map((channel, i) => (
                  <div key={i} className="bg-slate-700/30 border border-slate-600/30 rounded-xl p-4">
                    <h3 className="font-semibold text-white text-sm mb-1">{channel.title}</h3>
                    <a href={`mailto:${channel.email}`} className="text-green-400 hover:text-green-300 transition-colors text-sm">
                      {channel.email}
                    </a>
                    <p className="text-slate-500 text-xs mt-1">{channel.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <SectionCard
            icon={<AlertCircle className="w-5 h-5 text-blue-400" />}
            iconBg="bg-blue-500/15"
            title={t.notes.title}
          >
            <ul className="space-y-2.5 mt-4">
              {t.notes.items.map((note, i) => (
                <li key={i} className="flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                  <span className="text-slate-300 text-sm">{note}</span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <FileText className="w-6 h-6 text-slate-500 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-semibold text-white mb-2">{t.disclaimer.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{t.disclaimer.text}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-700/50">
          <div className="flex flex-col items-center gap-6">
            <img
              src="/iyzico_ile_ode_horizontal_white.png"
              alt="iyzico ile Ode"
              className="h-10 object-contain opacity-60 hover:opacity-100 transition-opacity"
            />
            <img
              src="/logo_band_white@2x.png"
              alt="iyzico payment methods"
              className="h-6 object-contain opacity-40 hover:opacity-70 transition-opacity"
            />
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
  description,
  children,
}: {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  description?: string;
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
          {description && <p className="text-slate-400 text-sm">{description}</p>}
        </div>
      </div>
      <div className="ml-14">{children}</div>
    </div>
  );
}
