import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  Upload,
  FileText,
  TrendingUp,
  Activity,
  Users,
  Clock,
  BarChart3,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Loader,
  X,
  Download,
  FileJson,
  MessageSquare,
  Send,
  Bot,
  User as UserIcon,
  Minimize2,
  Maximize2
} from 'lucide-react';

interface Session {
  id: string;
  session_name: string;
  source_type: string;
  total_calls: number;
  processed_calls: number;
  status: string;
  created_at: string;
  updated_at: string;
  insights: any;
  sentiment_summary: any;
}

export default function SaliytcsOverview() {
  const navigate = useNavigate();
  const { user, userProfile: profile } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadData, setUploadData] = useState({
    sessionName: '',
    sourceType: 'elevenlabs',
    file: null as File | null,
    jsonData: ''
  });

  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user]);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('saliytcs_sessions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setSessions(data || []);
    } catch (error) {
      console.error('Error loading sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/json') {
      alert('Lütfen sadece JSON dosyası yükleyin.');
      return;
    }

    setUploadData({ ...uploadData, file });

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        JSON.parse(content);
        setUploadData({ ...uploadData, file, jsonData: content });
      } catch (error) {
        alert('Geçersiz JSON formatı. Lütfen geçerli bir JSON dosyası yükleyin.');
        setUploadData({ ...uploadData, file: null, jsonData: '' });
      }
    };
    reader.readAsText(file);
  };


  const handleSubmit = async () => {
    if (!uploadData.sessionName || !uploadData.jsonData) {
      alert('Lütfen tüm alanları doldurun.');
      return;
    }

    try {
      setUploading(true);
      const parsedData = JSON.parse(uploadData.jsonData);

      let calls = [];
      if (Array.isArray(parsedData)) {
        calls = parsedData;
      } else if (parsedData.calls && Array.isArray(parsedData.calls)) {
        calls = parsedData.calls;
      } else if (parsedData.conversations && Array.isArray(parsedData.conversations)) {
        calls = parsedData.conversations;
      } else {
        alert('JSON formatı tanınmadı. "calls" veya "conversations" dizisi içermelidir.');
        return;
      }

      const { data: session, error: sessionError } = await supabase
        .from('saliytcs_sessions')
        .insert({
          user_id: user?.id,
          tenant_id: profile?.tenant_id,
          session_name: uploadData.sessionName,
          source_type: uploadData.sourceType,
          total_calls: calls.length,
          processed_calls: 0,
          status: 'processing',
          uploaded_data: parsedData
        })
        .select()
        .single();

      if (sessionError) throw sessionError;

      const callsToInsert = calls.map((call: any) => ({
        session_id: session.id,
        call_id: call.id || call.conversation_id || call.call_id,
        transcript: call.transcript || call.text || call.content || '',
        duration: call.duration || null,
        timestamp: call.timestamp || call.created_at || new Date().toISOString(),
        metadata: call
      }));

      const { error: callsError } = await supabase
        .from('saliytcs_calls')
        .insert(callsToInsert);

      if (callsError) throw callsError;

      alert('Veriler başarıyla yüklendi! Analiz işlemi başlatıldı.');
      setShowUploadModal(false);
      setUploadData({ sessionName: '', sourceType: 'elevenlabs', file: null, jsonData: '' });
      loadSessions();

    } catch (error) {
      console.error('Error uploading data:', error);
      alert('Veri yükleme sırasında bir hata oluştu.');
    } finally {
      setUploading(false);
    }
  };

  // Kumru AI Chat State
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  const sendChatMessage = async () => {
    const msg = chatInput.trim();
    if (!msg || chatLoading) return;

    setChatMessages(prev => [...prev, { role: 'user', text: msg }]);
    setChatInput('');
    setChatLoading(true);

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const res = await fetch(`${supabaseUrl}/functions/v1/kumru-ai-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      const aiText = data?.generated_text || data?.text || data?.response || data?.message || (typeof data === 'string' ? data : JSON.stringify(data));
      setChatMessages(prev => [...prev, { role: 'ai', text: aiText }]);
    } catch {
      setChatMessages(prev => [...prev, { role: 'ai', text: 'Baglanti hatasi. Lutfen tekrar deneyin.' }]);
    } finally {
      setChatLoading(false);
      setTimeout(() => chatInputRef.current?.focus(), 100);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-emerald-100 text-emerald-700';
      case 'processing': return 'bg-amber-100 text-amber-700';
      case 'failed': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'processing': return <Loader className="w-4 h-4 animate-spin" />;
      case 'failed': return <AlertCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  const stats = useMemo(() => ({
    total: sessions.length,
    completed: sessions.filter(s => s.status === 'completed').length,
    processing: sessions.filter(s => s.status === 'processing').length,
    totalCalls: sessions.reduce((sum, s) => sum + s.total_calls, 0),
  }), [sessions]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Background Image */}
      <div
        className="fixed inset-0 z-0 opacity-10"
        style={{
          backgroundImage: 'url(/AI-sound-waves.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      />

      <div className="max-w-7xl mx-auto space-y-6 relative z-10">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-8">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <div className="p-4 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl shadow-lg">
                <Activity className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                  Saliytcs
                </h1>
                <p className="text-slate-600 mt-2 text-lg">
                  Speech Analytics - Konuşma ve Çağrı Analiz Platformu
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowUploadModal(true)}
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl flex items-center gap-2"
            >
              <Upload className="w-5 h-5" />
              Yeni Analiz Başlat
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-blue-600 rounded-lg">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Toplam Analiz</h3>
              </div>
              <p className="text-3xl font-bold text-blue-600">{stats.total}</p>
            </div>

            <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-2xl p-6 border border-emerald-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-emerald-600 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Tamamlanan</h3>
              </div>
              <p className="text-3xl font-bold text-emerald-600">
                {stats.completed}
              </p>
            </div>

            <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-2xl p-6 border border-amber-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-amber-600 rounded-lg">
                  <Loader className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">İşleniyor</h3>
              </div>
              <p className="text-3xl font-bold text-amber-600">
                {stats.processing}
              </p>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-2xl p-6 border border-purple-200">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 bg-purple-600 rounded-lg">
                  <Users className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-slate-900">Toplam Çağrı</h3>
              </div>
              <p className="text-3xl font-bold text-purple-600">
                {stats.totalCalls}
              </p>
            </div>
          </div>

          {/* Kumru AI Chat */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <button
              onClick={() => setChatOpen(!chatOpen)}
              className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-md">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="text-left">
                  <h3 className="text-sm font-bold text-slate-900">Kumru AI Asistan</h3>
                  <p className="text-[11px] text-slate-500">Yapay zeka destekli soru-cevap</p>
                </div>
              </div>
              {chatOpen ? <Minimize2 className="w-5 h-5 text-slate-400" /> : <Maximize2 className="w-5 h-5 text-slate-400" />}
            </button>

            {chatOpen && (
              <div className="border-t border-slate-100">
                <div className="h-[360px] overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-slate-50 to-white">
                  {chatMessages.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full text-center px-4">
                      <div className="w-14 h-14 bg-gradient-to-br from-teal-100 to-emerald-100 rounded-2xl flex items-center justify-center mb-4">
                        <MessageSquare className="w-7 h-7 text-teal-600" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700 mb-1">Kumru AI'ya sorun</p>
                      <p className="text-xs text-slate-400 max-w-[260px]">Bilgi almak istediginiz konuyu yazin, yapay zeka size yanit verecek.</p>
                    </div>
                  )}
                  {chatMessages.map((m, i) => (
                    <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {m.role === 'ai' && (
                        <div className="w-7 h-7 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Bot className="w-4 h-4 text-white" />
                        </div>
                      )}
                      <div className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white rounded-br-md'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md shadow-sm'
                      }`}>
                        <p className="whitespace-pre-wrap">{m.text}</p>
                      </div>
                      {m.role === 'user' && (
                        <div className="w-7 h-7 bg-slate-200 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                          <UserIcon className="w-4 h-4 text-slate-600" />
                        </div>
                      )}
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="flex gap-2.5 justify-start">
                      <div className="w-7 h-7 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Bot className="w-4 h-4 text-white" />
                      </div>
                      <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 bg-teal-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
                <div className="p-3 border-t border-slate-100 bg-white">
                  <div className="flex gap-2">
                    <input
                      ref={chatInputRef}
                      type="text"
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } }}
                      placeholder="Mesajinizi yazin..."
                      className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all"
                      disabled={chatLoading}
                    />
                    <button
                      onClick={sendChatMessage}
                      disabled={!chatInput.trim() || chatLoading}
                      className="px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-gradient-to-r from-blue-50 to-slate-50 rounded-2xl p-6 border border-blue-200">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-600 rounded-xl">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">Speech Analytics Nedir?</h3>
                <p className="text-slate-700 leading-relaxed mb-4">
                  Saliytcs, konuşma metinlerinizi yapay zeka ile analiz ederek değerli içgörüler sunar.
                  ElevenLabs, Twilio veya diğer platformlardan aldığınız çağrı kayıtlarını yükleyerek:
                </p>
                <ul className="space-y-2 text-slate-700">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Müşteri duygu analizi (sentiment analysis)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Konuşulan konular ve trendler
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Anahtar kelime ve kavram çıkarımı
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Detaylı raporlama ve görselleştirme
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-12 text-center">
            <div className="max-w-md mx-auto">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center mx-auto mb-6">
                <FileText className="w-12 h-12 text-blue-600" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-3">Henüz Analiz Yok</h3>
              <p className="text-slate-600 mb-6">
                İlk speech analytics analizinizi başlatmak için yukarıdaki "Yeni Analiz Başlat" butonuna tıklayın.
              </p>
              <button
                onClick={() => setShowUploadModal(true)}
                className="px-8 py-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl inline-flex items-center gap-2"
              >
                <Upload className="w-5 h-5" />
                İlk Analizinizi Başlatın
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Analizler</h2>
            <div className="space-y-4">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => navigate(`/saliytcs/results/${session.id}`)}
                  className="group border border-slate-200 rounded-2xl p-6 hover:shadow-xl hover:border-blue-300 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-4 mb-3">
                        <h3 className="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {session.session_name}
                        </h3>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${getStatusColor(session.status)}`}>
                          {getStatusIcon(session.status)}
                          {session.status === 'completed' && 'Tamamlandı'}
                          {session.status === 'processing' && 'İşleniyor'}
                          {session.status === 'failed' && 'Başarısız'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                        <div>
                          <p className="text-xs text-slate-500 mb-1">Kaynak</p>
                          <p className="text-sm font-semibold text-slate-900 capitalize">{session.source_type}</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 mb-1">Toplam Çağrı</p>
                          <p className="text-sm font-semibold text-slate-900">{session.total_calls}</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 mb-1">İşlenen</p>
                          <p className="text-sm font-semibold text-slate-900">{session.processed_calls}</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500 mb-1">Oluşturulma</p>
                          <p className="text-sm font-semibold text-slate-900">
                            {new Date(session.created_at).toLocaleDateString('tr-TR')}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="ml-4">
                      <div className="p-3 bg-slate-100 rounded-xl group-hover:bg-blue-100 transition-colors">
                        <ChevronRight className="w-6 h-6 text-slate-600 group-hover:text-blue-600 transition-colors" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white p-8 rounded-t-3xl z-10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl">
                    <Upload className="w-8 h-8" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold">Yeni Analiz Başlat</h2>
                    <p className="text-blue-100 mt-1">Speech Analytics verilerinizi yükleyin</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowUploadModal(false)}
                  className="p-2 hover:bg-white/20 rounded-xl transition-colors"
                >
                  <X className="w-8 h-8" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">
                  Analiz Adı
                </label>
                <input
                  type="text"
                  value={uploadData.sessionName}
                  onChange={(e) => setUploadData({ ...uploadData, sessionName: e.target.value })}
                  placeholder="Örn: Ocak 2025 Müşteri Görüşmeleri"
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">
                  Veri Kaynağı
                </label>
                <select
                  value={uploadData.sourceType}
                  onChange={(e) => setUploadData({ ...uploadData, sourceType: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                >
                  <option value="elevenlabs">ElevenLabs</option>
                  <option value="twilio">Twilio</option>
                  <option value="custom">Özel Format</option>
                  <option value="other">Diğer</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-2">
                  JSON Dosyası Yükle
                </label>
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-blue-400 transition-all">
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer flex flex-col items-center gap-3"
                  >
                    <div className="p-4 bg-blue-100 rounded-full">
                      <FileJson className="w-8 h-8 text-blue-600" />
                    </div>
                    {uploadData.file ? (
                      <div>
                        <p className="text-sm font-semibold text-emerald-600">
                          {uploadData.file.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Dosya seçildi - Başka dosya seçmek için tıklayın
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          JSON dosyası seçin veya buraya sürükleyin
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Maksimum dosya boyutu: 10MB
                        </p>
                      </div>
                    )}
                  </label>
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-6">
                <h4 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-blue-600" />
                  JSON Format Örnekleri
                </h4>
                <div className="space-y-3 text-sm">
                  <div className="bg-white rounded-lg p-3 font-mono text-xs">
                    <p className="text-slate-600 mb-1">ElevenLabs Format:</p>
                    <pre className="text-slate-900">
{`{
  "conversations": [
    {
      "id": "conv_123",
      "transcript": "...",
      "timestamp": "2025-01-07T10:00:00Z"
    }
  ]
}`}
                    </pre>
                  </div>
                  <div className="bg-white rounded-lg p-3 font-mono text-xs">
                    <p className="text-slate-600 mb-1">Genel Format:</p>
                    <pre className="text-slate-900">
{`{
  "calls": [
    {
      "call_id": "123",
      "transcript": "...",
      "duration": 120
    }
  ]
}`}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => setShowUploadModal(false)}
                  className="flex-1 px-6 py-3 border border-slate-300 text-slate-700 rounded-xl font-semibold hover:bg-slate-50 transition-all"
                >
                  İptal
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={uploading || !uploadData.sessionName || !uploadData.jsonData}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {uploading ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      Yükleniyor...
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5" />
                      Yükle ve Analiz Başlat
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
