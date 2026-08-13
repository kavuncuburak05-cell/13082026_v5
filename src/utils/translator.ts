const TRANSLATION_MAP: Record<string, string> = {
  'Political Poll Conversation': 'Politik Anket Görüşmesi',
  'Political Opinion Poll': 'Politik Görüş Anketi',
  'Turkish survey introduction': 'Türkçe anket tanıtımı',
  'Conducting a survey': 'Anket yapılıyor',
  'Survey Completion': 'Anket Tamamlandı',
  'Customer Service Call': 'Müşteri Hizmetleri Araması',
  'Product Inquiry': 'Ürün Sorgusu',
  'Technical Support': 'Teknik Destek',
  'Sales Call': 'Satış Araması',
  'Feedback Collection': 'Geri Bildirim Toplama',
  'Appointment Scheduling': 'Randevu Planlaması',
  'Order Status': 'Sipariş Durumu',
  'Complaint Resolution': 'Şikayet Çözümü',
  'Information Request': 'Bilgi Talebi',
  'Follow-up Call': 'Takip Araması',

  'The agent initiated a 3-question survey about voting intentions. The user agreed to participate and answered the questions, indicating they would vote, that the economy was the most important factor influencing their decision, and that they rated the current government\'s performance as "neither good nor bad." After the survey, the user inquired about asking further questions, but the agent confirmed the survey was complete and thanked the user for their participation.':
  'Asistan, oy verme niyetleri hakkında 3 soruluk bir anket başlattı. Kullanıcı katılmayı kabul etti ve soruları yanıtladı; oy vereceğini, ekonominin kararını etkileyen en önemli faktör olduğunu ve mevcut hükümetin performansını "ne iyi ne kötü" olarak değerlendirdiğini belirtti. Anket sonrasında kullanıcı başka sorular sorup soramayacağını sordu, ancak asistan anketin tamamlandığını onaylayarak katılımı için teşekkür etti.',

  'The agent initiated a 3-question survey. The user agreed to participate. The survey covered voting intentions (yes), factors influencing voting decisions (economic policies), and the evaluation of the current government\'s performance (neither good nor bad). The agent thanked the user for their participation, and the user reciprocated.':
  'Asistan 3 soruluk bir anket başlattı. Kullanıcı katılmayı kabul etti. Anket oy verme niyetlerini (evet), oy verme kararlarını etkileyen faktörleri (ekonomik politikalar) ve mevcut hükümetin performansının değerlendirmesini (ne iyi ne kötü) kapsadı. Asistan kullanıcıya katılımı için teşekkür etti ve kullanıcı da karşılık verdi.',

  'The agent initiated a conversation to conduct a 3-question survey. The user acknowledged the survey invitation.':
  'Asistan 3 soruluk bir anket yapmak için görüşme başlattı. Kullanıcı anket davetini kabul etti.',

  'The agent initiated a 3-question survey. The user confirmed their availability and willingness to participate. The survey began with a question about voting intentions in the upcoming elections, and the user confirmed they plan to vote. The survey then asked about factors influencing the user\'s voting decision.':
  'Asistan 3 soruluk bir anket başlattı. Kullanıcı katılım için uygunluğunu ve istekliliğini onayladı. Anket, yaklaşan seçimlerde oy verme niyetleri hakkında bir soruyla başladı ve kullanıcı oy vermeyi planladığını onayladı. Anket daha sonra kullanıcının oy verme kararını etkileyen faktörler hakkında sordu.',

  'Successful': 'Başarılı',
  'Failed': 'Başarısız',
  'Completed': 'Tamamlandı',
  'In Progress': 'Devam Ediyor',
  'Pending': 'Bekliyor',
  'Cancelled': 'İptal Edildi',

  'economy': 'ekonomi',
  'health': 'sağlık',
  'education': 'eğitim',
  'security': 'güvenlik',
  'good': 'iyi',
  'bad': 'kötü',
  'neither good nor bad': 'ne iyi ne kötü',
  'excellent': 'mükemmel',
  'poor': 'zayıf',
  'yes': 'evet',
  'no': 'hayır',
  'maybe': 'belki',
};

export function translateToTurkish(text: string): string {
  if (!text) return text;

  let translatedText = text;

  for (const [english, turkish] of Object.entries(TRANSLATION_MAP)) {
    const regex = new RegExp(english.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    translatedText = translatedText.replace(regex, turkish);
  }

  return translatedText;
}

export function translateConversationLog(log: {
  agent_name?: string;
  summary?: string;
  status?: string;
  [key: string]: any;
}) {
  return {
    ...log,
    agent_name: log.agent_name ? translateToTurkish(log.agent_name) : log.agent_name,
    summary: log.summary ? translateToTurkish(log.summary) : log.summary,
    status: log.status ? translateToTurkish(log.status) : log.status,
  };
}
