import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { Brain, User, Sparkles, Copy, Send, FileText, TrendingUp, TrendingDown, Target, MessageSquare } from 'lucide-react';
import { mockAgentScorecards } from './mockData';

export default function AICoach() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [selectedAgentId, setSelectedAgentId] = useState(mockAgentScorecards[0].id);

  const agent = mockAgentScorecards.find(a => a.id === selectedAgentId) || mockAgentScorecards[0];
  const strongest = [...agent.kpiScores].sort((a, b) => b.scaleScore - a.scaleScore)[0];
  const weakest = [...agent.kpiScores].sort((a, b) => a.scaleScore - b.scaleScore)[0];

  const coachingNotes: Record<string, { summary: string; premiumImpact: string; recommendation: string; actionPlan: string; leaderTalkingPoints: string }> = {
    '1': {
      summary: 'Agent\'in performans puani 3.32 olarak hesaplanmistir. Genel olarak iyi seviyede bir performans gostermektedir.',
      premiumImpact: 'TBO en yuksek agirliga sahip KPI oldugundan toplam puan uzerinde belirleyici etki yaratmistir. Calisma gun carpani performans puanini degistirmemis, yalnizca nihai prim tutarina uygulanmistir.',
      recommendation: 'Gorusme kalitesi gelisim alani olarak gorunmektedir. Kalite coaching seanslarinin artirilmasi onerilir. Servis seviyesi de ortalama bandinda olup iyilestirme firsati vardir.',
      actionPlan: '1. Haftalik kalite dinleme seanslarina katilim\n2. SL iyilestirme icin AHT optimizasyonu\n3. TBO basarisini surdurmek icin mevcut stratejilerin devami',
      leaderTalkingPoints: 'Ayse genel olarak tutarli bir performans sergiliyor. TBO basarisi takdir edilmeli. Kalite alaninda hedef odakli gelisim plani olusturulmali.'
    },
    '2': {
      summary: 'Agent\'in performans puani 2.40 ile beklentinin altindadir. Veri eksikligi nedeniyle hesaplama tamamlanamamistir.',
      premiumImpact: 'Devamsizlik orani nedeniyle carpan 0.90 olarak hesaplanmistir. Ancak performans puani zaten prim esiginin altinda oldugu icin prim hak edisi bulunmamaktadir.',
      recommendation: 'TBO ve kalite puanlari acil mudahale gerektirmektedir. Kokluk analizi yapilmali ve bireysel gelisim plani olusturulmalidir.',
      actionPlan: '1. TBO dusuk performans kok neden analizi\n2. Kalite kocu atamasi\n3. Haftalik 1-1 gorusmeler\n4. 30 gunluk performans izleme plani',
      leaderTalkingPoints: 'Emre\'nin performansinda belirgin bir dusus var. Destekleyici yaklasimla kok nedenleri anlasilmali. PIP sureci baslatilmadan once kocluk firsati verilmeli.'
    },
    '3': {
      summary: 'Agent en yuksek performans gosteren calisandir. Tum KPI alanlari hedef uzerindedir. Puani 4.45 ile mukemmel bandindadir.',
      premiumImpact: 'Tam prim hak edisi (300 TL). Devamsizlik carpani 1.00, ceza kesintisi yok. Performans ve prim arasinda tam uyum.',
      recommendation: 'Mevcut performansi surdurmesi icin motivasyon kaynaklarinin korunmasi onemlidir. Mentor rolune gecis dusunulebilir.',
      actionPlan: '1. Takim ici mentor rolune atama\n2. Gelisim icin yeni hedefler belirleme\n3. Kariyer yol haritasi gorusmesi\n4. Basari hikayesinin takimla paylasimi',
      leaderTalkingPoints: 'Selin takimin yildiz performansi. Takdir ve odullendirme onemli. Mentoring firsati ile hem kendisi hem takim kazanabilir.'
    },
    '4': {
      summary: 'Agent\'in performans puani 3.85 ile iyi seviyededir. Ancak devamsizlik ve ceza kesintisi nedeniyle nihai prim onemli olcude azalmistir.',
      premiumImpact: 'Baz prim 200 TL iken, 0.80 devamsizlik carpani ve 25 TL ceza kesintisi sonucu nihai prim 135 TL olarak hesaplanmistir. Devamsizlik primi %20 azaltmistir.',
      recommendation: 'Performans puani iyi ancak devamsizlik sorunu giderilmelidir. Ceza kesintisinin kaynaklari arastirilmalidir.',
      actionPlan: '1. Devamsizlik nedenlerinin anlasilmasi\n2. Esneklik cozumlerinin degerlendirilmesi\n3. Ceza kaynaginin incelenmesi\n4. Gelecek donem icin devamsizlik hedefi belirleme',
      leaderTalkingPoints: 'Murat performans olarak basarili ancak devamsizlik ciddi prim etkisi yaratiyor. Nedenlerini anlayici yaklasimla sormali ve cozum odakli olmali.'
    },
    '5': {
      summary: 'Agent\'in puani 1.35 ile kritik seviyededir. Tum KPI alanlari hedef altindadir. Acil mudahale gerektirmektedir.',
      premiumImpact: 'Performans puani prim esiginin cok altinda oldugu icin prim hak edisi bulunmamaktadir. Devamsizlik carpani normal (1.00) ancak performans yetersizdir.',
      recommendation: 'Performans iyilestirme plani (PIP) baslatilmalidir. Tum KPI alanlarinda temelden baslayan bir gelisim programi gereklidir.',
      actionPlan: '1. 30 gunluk PIP baslangici\n2. Gunluk performans takibi\n3. Haftada 2 kocu seansi\n4. Egitim programlarina yonlendirme\n5. 30 gun sonunda yeniden degerlendirme',
      leaderTalkingPoints: 'Zeynep\'in performansi endise verici seviyede. PIP sureci destekleyici bir sekilde baslatilmali. Basarisizlik nedenlerini anlamak icin acik iletisim kurulmali.'
    }
  };

  const notes = coachingNotes[selectedAgentId] || coachingNotes['1'];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / AI Coach</p>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Brain className="w-6 h-6 text-blue-600" />
          {tr ? 'AI Performans Kocu' : 'AI Performance Coach'}
        </h1>
        <p className="text-xs text-slate-400 mt-1 uppercase tracking-wide">AI Coach</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Agent List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">{tr ? 'Agent Sec' : 'Select Agent'}</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {mockAgentScorecards.map(a => (
              <button
                key={a.id}
                onClick={() => setSelectedAgentId(a.id)}
                className={`w-full text-left p-4 flex items-center gap-3 transition-colors ${selectedAgentId === a.id ? 'bg-blue-50 border-l-2 border-l-blue-600' : 'hover:bg-slate-50 border-l-2 border-l-transparent'}`}
              >
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{a.agent.name}</p>
                  <p className="text-[10px] text-slate-400">{a.agent.team} &middot; {a.finalScore.toFixed(2)}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* AI Insights */}
        <div className="lg:col-span-3 space-y-5">
          {/* Agent Summary Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">{agent.agent.name}</p>
                <p className="text-xs text-slate-500">{agent.agent.team} &middot; Score: {agent.finalScore.toFixed(2)} &middot; Premium: {agent.finalPremium} TL</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-center px-4 py-2 bg-emerald-50 rounded-lg">
                <TrendingUp className="w-4 h-4 text-emerald-600 mx-auto mb-0.5" />
                <p className="text-[10px] text-emerald-700 font-medium">{strongest.code}</p>
              </div>
              <div className="text-center px-4 py-2 bg-red-50 rounded-lg">
                <TrendingDown className="w-4 h-4 text-red-500 mx-auto mb-0.5" />
                <p className="text-[10px] text-red-700 font-medium">{weakest.code}</p>
              </div>
            </div>
          </div>

          {/* Coaching Sections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />{tr ? 'Performans Ozeti' : 'Performance Summary'}
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">{notes.summary}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />{tr ? 'Prim Etkisi Aciklamasi' : 'Premium Impact'}
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">{notes.premiumImpact}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5" />{tr ? 'Koculuk Onerisi' : 'Coaching Recommendation'}
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">{notes.recommendation}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />{tr ? 'Lider Konusma Notlari' : 'Leader Talking Points'}
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">{notes.leaderTalkingPoints}</p>
            </div>
          </div>

          {/* Action Plan */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />{tr ? 'Gelecek Ay Aksiyon Plani' : 'Next Month Action Plan'}
            </h4>
            <div className="bg-slate-50 rounded-lg p-4">
              <pre className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-sans">{notes.actionPlan}</pre>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <button className="flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-blue-700 to-cyan-600 text-white rounded-xl text-xs font-semibold hover:from-blue-800 hover:to-cyan-700 transition-all shadow-md">
              <Sparkles className="w-3.5 h-3.5" />{tr ? 'Koculuk Notu Olustur' : 'Generate Coaching Note'}
            </button>
            <button className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition-colors">
              <Copy className="w-3.5 h-3.5" />{tr ? 'Ozeti Kopyala' : 'Copy Summary'}
            </button>
            <button className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition-colors">
              <Send className="w-3.5 h-3.5" />{tr ? 'Lidere Gonder' : 'Send to Leader'}
            </button>
            <button className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition-colors">
              <FileText className="w-3.5 h-3.5" />{tr ? 'Gelisim Aksiyonu Olustur' : 'Create Development Action'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
