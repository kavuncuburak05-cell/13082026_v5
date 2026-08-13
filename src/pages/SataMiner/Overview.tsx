import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, TrendingUp, Database, Activity, Play, Loader2, Sparkles, ArrowRight, Clock, CheckCircle, XCircle, AlertCircle, FileText, MessageSquare, X, StopCircle, RefreshCw, Building2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface ProjectStats {
  totalProjects: number;
  activeProjects: number;
  totalDatasets: number;
  totalResults: number;
}

export function SataMinerOverview() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any>(null);
  const [searchStatus, setSearchStatus] = useState('');
  const [searchError, setSearchError] = useState('');
  const [stats, setStats] = useState<ProjectStats>({
    totalProjects: 0,
    activeProjects: 0,
    totalDatasets: 0,
    totalResults: 0
  });
  const [recentProjects, setRecentProjects] = useState<any[]>([]);
  const [pendingInput, setPendingInput] = useState<{sessionId: string; message: string; fullContent?: any} | null>(null);
  const [isResponding, setIsResponding] = useState(false);
  const [userFeedback, setUserFeedback] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<string>('');

  useEffect(() => {
    loadStats();
    loadRecentProjects();
    checkPendingSessions();
  }, [user]);

  useEffect(() => {
    if (!user || !isSearching) return;

    const pollInterval = setInterval(() => {
      checkPendingSessions();
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [user, isSearching]);

  const checkPendingSessions = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('sata_miner_sessions')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'waiting_input')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data && data.pending_input) {
      setPendingInput({
        sessionId: data.session_id,
        message: data.pending_input.message || 'Onayınız bekleniyor',
        fullContent: data.current_state
      });
      setKeyword(data.keyword);
      setIsSearching(false);
      setSearchStatus('İnsan onayı bekleniyor...');
    }
  };

  const loadStats = async () => {
    if (!user) return;

    const [sessions, datasets] = await Promise.all([
      supabase.from('sata_miner_sessions').select('*', { count: 'exact' }).eq('user_id', user.id),
      supabase.from('mining_datasets').select('*', { count: 'exact' }).eq('user_id', user.id)
    ]);

    const activeSessions = await supabase
      .from('sata_miner_sessions')
      .select('*', { count: 'exact' })
      .eq('user_id', user.id)
      .eq('status', 'active');

    const completedSessions = await supabase
      .from('sata_miner_sessions')
      .select('*', { count: 'exact' })
      .eq('user_id', user.id)
      .eq('status', 'completed');

    setStats({
      totalProjects: sessions.count || 0,
      activeProjects: activeSessions.count || 0,
      totalDatasets: datasets.count || 0,
      totalResults: completedSessions.count || 0
    });
  };

  const loadRecentProjects = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('sata_miner_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);

    setRecentProjects(data || []);
  };

  const handleSearch = async () => {
    if (!keyword.trim() || !user) return;

    setIsSearching(true);
    setSearchResults(null);
    setSearchError('');
    setSearchStatus('Arama başlatılıyor...');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Oturum bulunamadı');
      }

      console.log('Session check:', {
        hasSession: !!session,
        hasAccessToken: !!session.access_token,
        tokenLength: session.access_token?.length,
        user: session.user?.email
      });

      setSearchStatus('Arama yapılıyor...');
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sata-miner-search`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ keyword })
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Edge function error:', {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });

        let errorData;
        try {
          errorData = JSON.parse(errorText);
        } catch {
          errorData = { error: errorText || 'Unknown error' };
        }

        throw new Error(errorData.error || errorData.details || `Request failed with status ${response.status}`);
      }

      setSearchStatus('Sonuçlar işleniyor...');
      const data = await response.json();

      if (data.needsHumanInput) {
        await supabase
          .from('sata_miner_sessions')
          .insert({
            user_id: user.id,
            session_id: data.sessionId,
            chat_id: data.chatId,
            keyword: keyword,
            status: 'waiting_input',
            pending_input: data.pendingInput
          });

        setPendingInput({
          sessionId: data.sessionId,
          message: data.pendingInput?.message || 'Onayınız bekleniyor',
          fullContent: data.data
        });
        setSearchStatus('İnsan onayı bekleniyor...');
        setIsSearching(false);
        return;
      }

      if (data.sessionId) {
        await supabase
          .from('sata_miner_sessions')
          .upsert({
            user_id: user.id,
            session_id: data.sessionId,
            chat_id: data.chatId,
            keyword: keyword,
            status: 'completed',
            current_state: data
          }, { onConflict: 'session_id' });
      }

      setSearchResults(data);
      setSearchStatus('Tamamlandı!');
      setTimeout(() => setSearchStatus(''), 2000);
      loadStats();
      loadRecentProjects();
    } catch (error) {
      console.error('Search error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Arama başarısız oldu. Lütfen tekrar deneyin.';
      setSearchError(errorMessage);
      setSearchStatus('');
    } finally {
      setIsSearching(false);
    }
  };

  const handleStartLeadScan = async () => {
    setIsScanning(true);
    setScanStatus('Tarama başlatılıyor...');

    try {
      const response = await fetch('https://primary-production-4731.up.railway.app/webhook/8398388a-2e2f-4261-a947-8e97ea0bb1b9/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'start_lead_scan',
          userId: user?.id,
          timestamp: new Date().toISOString()
        })
      });

      if (!response.ok) {
        throw new Error('Tarama başlatılamadı');
      }

      const data = await response.json();

      if (data.status) {
        setScanStatus(`Durum: ${data.status}`);
      } else if (data.executionId) {
        setScanStatus(`İşlem başlatıldı (ID: ${data.executionId})`);
      } else {
        setScanStatus('Tarama başarıyla başlatıldı');
      }

      setTimeout(() => {
        setScanStatus('');
        setIsScanning(false);
      }, 5000);
    } catch (error) {
      console.error('Lead scan error:', error);
      setScanStatus('Hata: Tarama başlatılamadı');
      setTimeout(() => {
        setScanStatus('');
        setIsScanning(false);
      }, 5000);
    }
  };

  const handleTerminateSession = async () => {
    if (!pendingInput || !user) return;

    const confirmTerminate = window.confirm('Bu işlemi sonlandırmak istediğinizden emin misiniz? Tüm Flowise süreci durdurulacak ve session silinecektir.');
    if (!confirmTerminate) return;

    setIsResponding(true);
    setSearchStatus('İşlem sonlandırılıyor...');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Oturum bulunamadı');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sata-miner-search`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'terminate',
            sessionId: pendingInput.sessionId
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Terminate failed:', errorData);
        throw new Error(errorData.error || 'Terminate failed');
      }

      await supabase
        .from('sata_miner_sessions')
        .update({
          status: 'terminated',
          pending_input: null,
          updated_at: new Date().toISOString()
        })
        .eq('session_id', pendingInput.sessionId);

      setPendingInput(null);
      setUserFeedback('');
      setSearchStatus('İşlem sonlandırıldı.');
      setTimeout(() => setSearchStatus(''), 3000);

      loadStats();
      loadRecentProjects();
    } catch (error) {
      console.error('Terminate error:', error);
      setSearchError('İşlem sonlandırılamadı. Lütfen tekrar deneyin.');
    } finally {
      setIsResponding(false);
    }
  };

  const handleHumanResponse = async (approved: boolean) => {
    if (!pendingInput || !user) return;

    setIsResponding(true);
    setSearchStatus(approved ? 'Onaylandı, devam ediliyor...' : 'Revize ediliyor...');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Oturum bulunamadı');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sata-miner-search`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'respond',
            sessionId: pendingInput.sessionId,
            response: approved ? (userFeedback.trim() || 'proceed') : 'reject'
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Response failed:', errorData);
        throw new Error(errorData.error || 'Response failed');
      }

      const data = await response.json();
      console.log('Response success:', data);
      console.log('needsHumanInput:', data.needsHumanInput);
      console.log('Will close modal:', !data.needsHumanInput);

      if (data.needsHumanInput === true) {
        console.log('New human input needed, keeping modal open');
        setPendingInput({
          sessionId: data.sessionId,
          message: data.pendingInput?.message || data.data?.question || data.data?.text || 'Onay gerekiyor',
          fullContent: data.data
        });
        setSearchStatus('Yeni onay bekleniyor...');
        setIsResponding(false);
        return;
      }

      console.log('Closing modal and completing...');

      await supabase
        .from('sata_miner_sessions')
        .update({
          status: 'completed',
          current_state: data,
          pending_input: null
        })
        .eq('session_id', pendingInput.sessionId);

      setSearchResults(data);
      setPendingInput(null);
      setUserFeedback('');
      setSearchStatus('Tamamlandı!');
      setTimeout(() => setSearchStatus(''), 2000);

      loadStats();
      loadRecentProjects();
    } catch (error) {
      console.error('Response error:', error);
      setSearchError('Yanıt gönderilemedi. Lütfen tekrar deneyin.');
      setPendingInput(null);
      setUserFeedback('');
    } finally {
      setIsResponding(false);
    }
  };

  return (
    <div className="space-y-8 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
            Sata Miner
          </h1>
          <p className="text-slate-600 mt-2 text-lg">
            Web arama ve veri madenciliği platformu
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => navigate('/sata-miner/companies')}
            className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-3 hover:scale-105"
          >
            <Building2 className="w-5 h-5" />
            <span>Firmalar</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => navigate('/sata-miner/results')}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-3 hover:scale-105"
          >
            <FileText className="w-5 h-5" />
            <span>Tüm Sonuçlar</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-2xl shadow-lg border border-blue-200 hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-700 uppercase tracking-wide">Toplam Arama</p>
              <p className="text-4xl font-bold text-blue-900 mt-3">{stats.totalProjects}</p>
            </div>
            <div className="p-4 bg-white/50 backdrop-blur-sm rounded-xl">
              <Database className="w-8 h-8 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 p-6 rounded-2xl shadow-lg border border-emerald-200 hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-emerald-700 uppercase tracking-wide">Aktif Projeler</p>
              <p className="text-4xl font-bold text-emerald-900 mt-3">{stats.activeProjects}</p>
            </div>
            <div className="p-4 bg-white/50 backdrop-blur-sm rounded-xl">
              <Activity className="w-8 h-8 text-emerald-600" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-50 to-slate-100 p-6 rounded-2xl shadow-lg border border-slate-200 hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Veri Setleri</p>
              <p className="text-4xl font-bold text-slate-900 mt-3">{stats.totalDatasets}</p>
            </div>
            <div className="p-4 bg-white/50 backdrop-blur-sm rounded-xl">
              <TrendingUp className="w-8 h-8 text-slate-600" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-amber-100 p-6 rounded-2xl shadow-lg border border-amber-200 hover:shadow-xl transition-all duration-300 hover:scale-105">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-700 uppercase tracking-wide">Analiz Sonuçları</p>
              <p className="text-4xl font-bold text-amber-900 mt-3">{stats.totalResults}</p>
            </div>
            <div className="p-4 bg-white/50 backdrop-blur-sm rounded-xl">
              <Search className="w-8 h-8 text-amber-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-10 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl"></div>

        <div className="relative z-10 max-w-4xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <Sparkles className="w-6 h-6 text-blue-400" />
            </div>
            <h2 className="text-3xl font-bold text-white">Sata Miner Başlat</h2>
          </div>
          <p className="text-slate-300 mb-8 text-lg">
            Anahtar kelime girerek AI destekli web araması yapın ve verileri analiz edin
          </p>

          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-1 relative group">
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="Anahtar kelime girin (örn: teknoloji trendleri 2024)"
                  className="w-full px-6 py-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                  disabled={isSearching}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-emerald-500/20 rounded-xl opacity-0 group-focus-within:opacity-100 transition-opacity -z-10 blur-xl"></div>
              </div>
              <button
                onClick={handleSearch}
                disabled={isSearching || !keyword.trim()}
                className="px-8 py-4 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center gap-3 shadow-lg hover:shadow-blue-500/50 hover:scale-105 disabled:hover:scale-100"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Aranıyor...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5" />
                    <span>Başlat</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {searchStatus && (
              <div className="flex items-center gap-3 bg-blue-500/20 backdrop-blur-sm border border-blue-400/30 rounded-xl px-6 py-3">
                <Loader2 className="w-5 h-5 text-blue-300 animate-spin" />
                <span className="text-blue-100 font-medium">{searchStatus}</span>
              </div>
            )}

            {searchError && (
              <div className="flex items-center gap-3 bg-red-500/20 backdrop-blur-sm border border-red-400/30 rounded-xl px-6 py-3">
                <span className="text-red-100 font-medium">❌ {searchError}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {pendingInput && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full p-8 my-8 animate-in fade-in duration-300 relative">
            <button
              onClick={() => {
                setPendingInput(null);
                setUserFeedback('');
                setIsResponding(false);
              }}
              className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-lg transition-colors duration-200 group"
              title="Kapat"
            >
              <X className="w-6 h-6 text-slate-400 group-hover:text-slate-600" />
            </button>

            <div className="flex items-center gap-3 mb-6 pr-12">
              <div className="p-3 bg-amber-100 rounded-xl">
                <AlertCircle className="w-8 h-8 text-amber-600" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900">İnsan Onayı Gerekiyor</h3>
                <p className="text-sm text-slate-600">İşleme devam etmek için onayınızı bekliyor</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-6 mb-6 border border-slate-200 max-h-[55vh] overflow-y-auto">
              <div className="prose prose-slate max-w-none">
                <div className="text-slate-800 text-base font-medium leading-relaxed whitespace-pre-wrap mb-2">
                  {pendingInput.message}
                </div>

                {pendingInput.fullContent && (
                  <div className="mt-6 pt-6 border-t-2 border-slate-300">
                    <h4 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-blue-600" />
                      Detaylı İçerik
                    </h4>
                    <div className="space-y-4 text-slate-700">
                      {typeof pendingInput.fullContent === 'string' ? (
                        <div className="whitespace-pre-wrap text-base leading-relaxed">
                          {pendingInput.fullContent}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {pendingInput.fullContent.text && (
                            <div className="whitespace-pre-wrap text-base leading-relaxed">
                              {pendingInput.fullContent.text}
                            </div>
                          )}
                          {pendingInput.fullContent.outline && (
                            <div className="bg-white rounded-lg p-5 border border-slate-200 shadow-sm">
                              <h5 className="font-bold text-slate-900 mb-3 text-base">Plan:</h5>
                              <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                                {typeof pendingInput.fullContent.outline === 'string'
                                  ? pendingInput.fullContent.outline
                                  : JSON.stringify(pendingInput.fullContent.outline, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                  <MessageSquare className="w-5 h-5 text-blue-600" />
                  Yorumunuz (Opsiyonel)
                </label>
                <textarea
                  value={userFeedback}
                  onChange={(e) => setUserFeedback(e.target.value)}
                  placeholder="İsterseniz buraya yorum ekleyebilirsiniz... (örn: 'Daha fazla rekabet analizi ekle', 'SEO odaklı olsun')"
                  disabled={isResponding}
                  rows={3}
                  className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed resize-none text-sm text-slate-700 placeholder:text-slate-400 leading-relaxed"
                />
                <p className="text-sm text-slate-500 mt-2">
                  <strong>Onayla ve Devam Et:</strong> İçerik kabul edilir, sonraki aşamaya geçilir<br />
                  <strong>Revize Et:</strong> İçerik reddedilir, AI yeniden üretir (yorumunuza göre)
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => handleHumanResponse(false)}
                  disabled={isResponding}
                  className="flex-1 px-5 py-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl font-bold text-base disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 shadow-lg hover:shadow-amber-500/50 hover:scale-105 disabled:hover:scale-100"
                >
                  {isResponding ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <RefreshCw className="w-5 h-5" />
                      <span>Revize Et</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => handleHumanResponse(true)}
                  disabled={isResponding}
                  className="flex-1 px-5 py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl font-bold text-base disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 shadow-lg hover:shadow-emerald-500/50 hover:scale-105 disabled:hover:scale-100"
                >
                  {isResponding ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle className="w-5 h-5" />
                      <span>Onayla ve Devam Et</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <button
                  onClick={handleTerminateSession}
                  disabled={isResponding}
                  className="w-full px-5 py-3 bg-gradient-to-r from-slate-600 to-slate-700 hover:from-slate-700 hover:to-slate-800 text-white rounded-xl font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 shadow-md hover:shadow-slate-500/50"
                >
                  <StopCircle className="w-4 h-4" />
                  <span>İşlemi Sonlandır (Flowise'ı Durdur)</span>
                </button>
              </div>
            </div>

            {searchStatus && (
              <div className="mt-4 flex items-center gap-2 text-sm text-slate-600 bg-blue-50 px-4 py-2 rounded-lg">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                <span>{searchStatus}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {searchResults && (
        <div className="bg-white rounded-2xl p-8 shadow-lg border border-slate-200">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-emerald-50 rounded-lg">
              <Search className="w-6 h-6 text-emerald-600" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900">Arama Sonuçları</h3>
          </div>

          {searchResults.success && (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-emerald-50 to-blue-50 rounded-xl p-6 border border-emerald-200">
                <div className="flex items-center gap-3 mb-3">
                  <Sparkles className="w-5 h-5 text-emerald-600" />
                  <h4 className="font-semibold text-slate-900 text-lg">Anahtar Kelime</h4>
                </div>
                <p className="text-slate-700 text-lg font-medium">{searchResults.keyword}</p>
              </div>

              <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                <div className="flex items-center gap-3 mb-3">
                  <Activity className="w-5 h-5 text-blue-600" />
                  <h4 className="font-semibold text-slate-900 text-lg">Flowise Yanıtı</h4>
                </div>
                <div className="prose prose-slate max-w-none">
                  {typeof searchResults.data === 'string' ? (
                    <p className="text-slate-700 whitespace-pre-wrap">{searchResults.data}</p>
                  ) : (
                    <pre className="text-sm text-slate-700 overflow-auto max-h-96 font-mono bg-white p-4 rounded-lg">
                      {JSON.stringify(searchResults.data, null, 2)}
                    </pre>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Clock className="w-4 h-4" />
                <span>Zaman: {new Date(searchResults.timestamp).toLocaleString('tr-TR')}</span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 rounded-2xl p-8 shadow-lg border border-emerald-200">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-xl shadow-lg">
              <Search className="w-7 h-7 text-white" />
            </div>
            <div>
              <h3 className="text-2xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                Lead Tarama
              </h3>
              <p className="text-slate-600 text-sm">Otomatik lead tarama işlemini başlat</p>
            </div>
          </div>
          <button
            onClick={handleStartLeadScan}
            disabled={isScanning}
            className="px-8 py-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white rounded-xl font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center gap-3 shadow-lg hover:shadow-emerald-500/50 hover:scale-105 disabled:hover:scale-100"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin" />
                <span>Tarama Yapılıyor...</span>
              </>
            ) : (
              <>
                <Play className="w-6 h-6" />
                <span>Lead Tarama Başlat</span>
              </>
            )}
          </button>
        </div>

        {scanStatus && (
          <div className="mt-4 bg-white rounded-xl p-5 border-2 border-emerald-200 shadow-md">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                {scanStatus.includes('Hata') ? (
                  <XCircle className="w-6 h-6 text-red-500" />
                ) : (
                  <CheckCircle className="w-6 h-6 text-emerald-500 animate-pulse" />
                )}
              </div>
              <p className="text-slate-800 font-semibold">{scanStatus}</p>
            </div>
          </div>
        )}

        <div className="mt-6 bg-white/50 backdrop-blur-sm rounded-xl p-5 border border-emerald-100">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-slate-700 leading-relaxed">
              <p className="font-semibold text-slate-900 mb-1">Otomatik Lead Tarama Sistemi</p>
              <p>Bu işlem, potansiyel müşteri verilerini otomatik olarak tarar ve analiz eder. Tarama tamamlandığında sonuçlar otomatik olarak sisteme aktarılır.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-8 shadow-lg border border-slate-200">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Clock className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900">Son Aramalar</h3>
          </div>
          <button
            onClick={() => navigate('/sata-miner/results')}
            className="text-blue-600 hover:text-blue-700 font-semibold text-sm flex items-center gap-2 hover:gap-3 transition-all"
          >
            Tümünü Gör
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        {recentProjects.length === 0 ? (
          <div className="text-center py-16">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-100 mb-4">
              <Search className="w-8 h-8 text-slate-400" />
            </div>
            <p className="text-slate-500 text-lg">Henüz arama yok. Yukarıdan arama yaparak başlayın!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentProjects.map((session: any) => {
              const getStatusInfo = (status: string) => {
                switch(status) {
                  case 'completed':
                    return { icon: CheckCircle, bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Tamamlandı' };
                  case 'active':
                    return { icon: Activity, bg: 'bg-blue-100', text: 'text-blue-700', label: 'Aktif' };
                  case 'waiting_input':
                    return { icon: Clock, bg: 'bg-amber-100', text: 'text-amber-700', label: 'Bekliyor' };
                  case 'failed':
                    return { icon: XCircle, bg: 'bg-red-100', text: 'text-red-700', label: 'Başarısız' };
                  default:
                    return { icon: Clock, bg: 'bg-slate-100', text: 'text-slate-700', label: status };
                }
              };

              const statusInfo = getStatusInfo(session.status);
              const StatusIcon = statusInfo.icon;

              return (
                <div
                  key={session.id}
                  onClick={() => navigate('/sata-miner/results')}
                  className="group flex items-center justify-between p-5 bg-gradient-to-r from-slate-50 to-white border border-slate-200 rounded-xl hover:shadow-lg hover:border-blue-300 transition-all duration-300 cursor-pointer"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div className="p-2.5 bg-blue-500 rounded-lg group-hover:scale-110 transition-transform">
                      <Search className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-900 text-lg mb-1 group-hover:text-blue-600 transition-colors">
                        {session.keyword}
                      </h4>
                      <p className="text-sm text-slate-500">
                        {new Date(session.created_at).toLocaleString('tr-TR', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${statusInfo.bg} ${statusInfo.text}`}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      {statusInfo.label}
                    </span>
                    <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
