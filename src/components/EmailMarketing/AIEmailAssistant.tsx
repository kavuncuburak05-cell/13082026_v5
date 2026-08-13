import { useState } from 'react';
import {
  Sparkles, Send, Copy, Check, RotateCcw, Wand2, PenLine,
  MessageSquare, Loader2, ChevronDown, X, Lightbulb, Zap
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Props {
  language: string;
  onInsertHtml: (html: string) => void;
  onInsertSubject: (subject: string) => void;
  currentHtml: string;
  currentSubject: string;
}

type TabType = 'generate' | 'improve' | 'subject';
type ToneType = 'professional' | 'friendly' | 'urgent' | 'creative' | 'formal';

interface HistoryItem {
  prompt: string;
  result: string;
  type: TabType;
  timestamp: Date;
}

const QUICK_PROMPTS_TR: Record<TabType, string[]> = {
  generate: [
    'Yeni ürün tanıtım maili oluştur',
    'Hoşgeldin e-postası yaz',
    'İndirim kampanyası duyurusu hazırla',
    'Aylık bülten şablonu oluştur',
    'Etkinlik davetiyesi tasarla',
    'Geri bildirim isteme maili yaz',
  ],
  improve: [
    'Daha dikkat çekici yap',
    'CTA butonları ekle',
    'Mobil uyumlu hale getir',
    'Görsel olarak zenginleştir',
    'Daha kısa ve öz hale getir',
    'Sosyal medya linkleri ekle',
  ],
  subject: [
    'Ürün tanıtımı için konu satırları',
    'İndirim kampanyası için konu satırları',
    'Etkinlik davetiyesi için konu satırları',
    'Bülten için konu satırları',
    'Yeniden etkileşim için konu satırları',
  ],
};

const QUICK_PROMPTS_EN: Record<TabType, string[]> = {
  generate: [
    'Create a product announcement email',
    'Write a welcome email',
    'Prepare a discount campaign announcement',
    'Create a monthly newsletter template',
    'Design an event invitation',
    'Write a feedback request email',
  ],
  improve: [
    'Make it more attention-grabbing',
    'Add CTA buttons',
    'Make it mobile-friendly',
    'Enrich it visually',
    'Make it shorter and concise',
    'Add social media links',
  ],
  subject: [
    'Subject lines for product launch',
    'Subject lines for discount campaign',
    'Subject lines for event invitation',
    'Subject lines for newsletter',
    'Subject lines for re-engagement',
  ],
};

export default function AIEmailAssistant({ language, onInsertHtml, onInsertSubject, currentHtml, currentSubject }: Props) {
  const tr = language === 'tr';
  const [activeTab, setActiveTab] = useState<TabType>('generate');
  const [prompt, setPrompt] = useState('');
  const [tone, setTone] = useState<ToneType>('professional');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [usedProvider, setUsedProvider] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const quickPrompts = tr ? QUICK_PROMPTS_TR : QUICK_PROMPTS_EN;

  const tones: { value: ToneType; label: string }[] = [
    { value: 'professional', label: tr ? 'Profesyonel' : 'Professional' },
    { value: 'friendly', label: tr ? 'Samimi' : 'Friendly' },
    { value: 'urgent', label: tr ? 'Acil' : 'Urgent' },
    { value: 'creative', label: tr ? 'Yaratıcı' : 'Creative' },
    { value: 'formal', label: tr ? 'Resmi' : 'Formal' },
  ];

  const tabs: { value: TabType; label: string; icon: typeof Wand2; desc: string }[] = [
    {
      value: 'generate',
      label: tr ? 'Oluştur' : 'Generate',
      icon: Wand2,
      desc: tr ? 'Sıfırdan e-posta içeriği oluştur' : 'Generate email content from scratch',
    },
    {
      value: 'improve',
      label: tr ? 'Geliştir' : 'Improve',
      icon: PenLine,
      desc: tr ? 'Mevcut içeriği geliştir' : 'Improve existing content',
    },
    {
      value: 'subject',
      label: tr ? 'Konu Satırı' : 'Subject Line',
      icon: MessageSquare,
      desc: tr ? 'Konu satırı önerileri al' : 'Get subject line suggestions',
    },
  ];

  const handleGenerate = async (customPrompt?: string) => {
    const finalPrompt = customPrompt || prompt;
    if (!finalPrompt.trim()) return;

    setLoading(true);
    setError('');
    setResult('');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-email-content`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: finalPrompt,
          tone,
          language,
          type: activeTab,
          currentHtml: activeTab === 'improve' ? currentHtml : '',
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate content');
      }

      setResult(data.content || '');
      setUsedProvider(data.provider || '');
      setHistory(prev => [{
        prompt: finalPrompt,
        result: data.content || '',
        type: activeTab,
        timestamp: new Date(),
      }, ...prev].slice(0, 20));

      if (!customPrompt) setPrompt('');
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleInsert = () => {
    if (activeTab === 'subject') return;
    onInsertHtml(result);
    setResult('');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubjectClick = (line: string) => {
    const cleaned = line.replace(/^\d+[\.\)]\s*/, '').replace(/^[""]|[""]$/g, '').trim();
    if (cleaned) onInsertSubject(cleaned);
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-2xl border border-slate-700 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-700/50 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/20">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              {tr ? 'AI Asistan' : 'AI Assistant'}
            </h3>
            <p className="text-[10px] text-slate-400">
              {tr ? 'E-posta içeriği oluşturmak için AI desteği' : 'AI-powered email content generation'}
            </p>
          </div>
        </div>
        {history.length > 0 && (
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="text-xs text-slate-400 hover:text-slate-300 flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            {tr ? `Geçmiş (${history.length})` : `History (${history.length})`}
          </button>
        )}
      </div>

      <div className="flex border-b border-slate-700/50">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.value;
          return (
            <button
              key={tab.value}
              onClick={() => { setActiveTab(tab.value); setResult(''); setError(''); }}
              className={`flex-1 px-3 py-3 text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                isActive
                  ? 'text-emerald-400 bg-emerald-500/10 border-b-2 border-emerald-400'
                  : 'text-slate-400 hover:text-slate-300 hover:bg-slate-700/30'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="p-4 space-y-3">
        {activeTab === 'improve' && !currentHtml.trim() && (
          <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
            <Lightbulb className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-300">
              {tr
                ? 'Geliştirmek için önce içerik alanına bir HTML e-posta içeriği yazın veya "Oluştur" sekmesini kullanın.'
                : 'Write some HTML email content first or use the "Generate" tab to create content to improve.'}
            </p>
          </div>
        )}

        <div className="flex gap-2">
          <select
            value={tone}
            onChange={e => setTone(e.target.value as ToneType)}
            className="px-3 py-2 bg-slate-700 border border-slate-600 rounded-xl text-xs text-slate-300 focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          >
            {tones.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickPrompts[activeTab].map((qp, i) => (
            <button
              key={i}
              onClick={() => handleGenerate(qp)}
              disabled={loading || (activeTab === 'improve' && !currentHtml.trim())}
              className="px-2.5 py-1 bg-slate-700/50 hover:bg-slate-700 border border-slate-600/50 rounded-lg text-[11px] text-slate-300 hover:text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Zap className="w-2.5 h-2.5 inline mr-1 text-emerald-400" />
              {qp}
            </button>
          ))}
        </div>

        <div className="relative">
          <textarea
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            rows={3}
            placeholder={
              activeTab === 'generate'
                ? (tr ? 'Nasıl bir e-posta içeriği oluşturmak istiyorsunuz?' : 'What kind of email content do you want to create?')
                : activeTab === 'improve'
                  ? (tr ? 'İçeriği nasıl geliştirmek istiyorsunuz?' : 'How would you like to improve the content?')
                  : (tr ? 'E-posta konusu ne hakkında?' : 'What is the email about?')
            }
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleGenerate();
              }
            }}
            className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-sm text-slate-200 placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
          />
          <button
            onClick={() => handleGenerate()}
            disabled={loading || !prompt.trim() || (activeTab === 'improve' && !currentHtml.trim())}
            className="absolute right-2 bottom-2 p-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg hover:from-emerald-600 hover:to-teal-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
            <p className="text-xs text-red-300">{error}</p>
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-6">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-8 h-8 border-2 border-emerald-500/30 rounded-full" />
                <div className="absolute inset-0 w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
              </div>
              <span className="text-sm text-slate-400">
                {tr ? 'AI içerik oluşturuyor...' : 'AI is generating content...'}
              </span>
            </div>
          </div>
        )}

        {result && !loading && (
          <div className="space-y-3 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                <Check className="w-3 h-3" />
                {tr ? 'İçerik oluşturuldu' : 'Content generated'}
                {usedProvider && (
                  <span className="px-1.5 py-0.5 bg-slate-700 rounded text-[10px] text-slate-300 font-normal uppercase">
                    {usedProvider}
                  </span>
                )}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-400 hover:text-white bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copied ? (tr ? 'Kopyalandı' : 'Copied') : (tr ? 'Kopyala' : 'Copy')}
                </button>
                {activeTab !== 'subject' && (
                  <button
                    onClick={handleInsert}
                    className="flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-gradient-to-r from-emerald-500 to-teal-600 rounded-lg hover:from-emerald-600 hover:to-teal-700 transition-all shadow-md"
                  >
                    <Wand2 className="w-3 h-3" />
                    {tr ? 'İçeriği Kullan' : 'Use Content'}
                  </button>
                )}
              </div>
            </div>

            {activeTab === 'subject' ? (
              <div className="space-y-1.5">
                {result.split('\n').filter(l => l.trim()).map((line, i) => (
                  <button
                    key={i}
                    onClick={() => handleSubjectClick(line)}
                    className="w-full text-left px-3 py-2.5 bg-slate-700/50 hover:bg-slate-700 border border-slate-600/50 hover:border-emerald-500/30 rounded-xl text-sm text-slate-200 transition-all group"
                  >
                    <span className="text-emerald-400 mr-2 text-xs">{i + 1}.</span>
                    {line.replace(/^\d+[\.\)]\s*/, '')}
                    <span className="float-right text-[10px] text-slate-500 group-hover:text-emerald-400 transition-colors">
                      {tr ? 'Tıkla & Kullan' : 'Click to use'}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="relative">
                <div
                  className="max-h-64 overflow-y-auto p-4 bg-slate-800/50 border border-slate-600/50 rounded-xl text-sm text-slate-200 prose prose-sm prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: result }}
                />
                <div className="mt-2 max-h-32 overflow-y-auto">
                  <pre className="p-3 bg-slate-800 border border-slate-700 rounded-xl text-[11px] text-slate-400 font-mono whitespace-pre-wrap break-all">
                    {result}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}

        {showHistory && history.length > 0 && (
          <div className="border-t border-slate-700/50 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                {tr ? 'Geçmiş İşlemler' : 'Past Generations'}
              </span>
              <button
                onClick={() => setShowHistory(false)}
                className="p-1 text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {history.map((item, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setResult(item.result);
                    setActiveTab(item.type);
                    setShowHistory(false);
                  }}
                  className="w-full text-left px-3 py-2 bg-slate-700/30 hover:bg-slate-700/50 rounded-lg transition-colors group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300 truncate flex-1">{item.prompt}</span>
                    <span className="text-[10px] text-slate-500 flex-shrink-0 ml-2">
                      {tabs.find(t => t.value === item.type)?.label}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
