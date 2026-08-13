import { useState, useEffect, useCallback } from 'react';
import { Video, Plus, RefreshCw, Trash2, ExternalLink, Clock, Users, FileText, CheckCircle, AlertCircle, Loader2, Monitor } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface MeetingRecording {
  id: string;
  meeting_url: string;
  platform: string;
  title: string;
  recall_bot_id: string | null;
  status: string;
  recording_url: string | null;
  transcript: string | null;
  duration_seconds: number | null;
  participants: Array<{ id?: string; name?: string }>;
  ai_summary: string | null;
  ai_action_items: Array<{ text: string; assignee?: string }>;
  error_message: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  pending: { label: 'Bekliyor', color: 'bg-slate-100 text-slate-700', icon: Clock },
  joining: { label: 'Toplantiya Katiliyor', color: 'bg-blue-100 text-blue-700', icon: Loader2 },
  recording: { label: 'Kaydediyor', color: 'bg-red-100 text-red-700', icon: Video },
  processing: { label: 'Isleniyor', color: 'bg-amber-100 text-amber-700', icon: RefreshCw },
  completed: { label: 'Tamamlandi', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
  failed: { label: 'Basarisiz', color: 'bg-red-100 text-red-700', icon: AlertCircle },
};

const platformLabels: Record<string, string> = {
  teams: 'Microsoft Teams',
  zoom: 'Zoom',
  google_meet: 'Google Meet',
};

export default function MeetingRecorder() {
  const { userProfile, user } = useAuth();
  const [meetings, setMeetings] = useState<MeetingRecording[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [selectedMeeting, setSelectedMeeting] = useState<MeetingRecording | null>(null);

  const loadMeetings = useCallback(async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from('meeting_recordings')
        .select('*')
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setMeetings(data || []);
    } catch (err: any) {
      console.error('Error loading meetings:', err);
    } finally {
      setLoading(false);
    }
  }, [userProfile?.tenant_id]);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  // Auto-refresh active meetings every 15 seconds
  useEffect(() => {
    const hasActive = meetings.some(m => ['pending', 'joining', 'recording', 'processing'].includes(m.status));
    if (!hasActive) return;

    const interval = setInterval(loadMeetings, 15000);
    return () => clearInterval(interval);
  }, [meetings, loadMeetings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingUrl.trim()) return;
    setError('');
    setSubmitting(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-recall-bot`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            meeting_url: meetingUrl.trim(),
            title: meetingTitle.trim() || undefined,
          }),
        }
      );

      const result = await response.json();
      if (!response.ok) {
        const detail = result.details ? `\n${result.details}` : '';
        throw new Error(`${result.error || 'Bot olusturulamadi'}${detail}`);
      }

      setMeetingUrl('');
      setMeetingTitle('');
      setShowNewForm(false);
      await loadMeetings();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bu toplanti kaydini silmek istediginizden emin misiniz?')) return;
    await supabase.from('meeting_recordings').delete().eq('id', id);
    setMeetings(meetings.filter(m => m.id !== id));
    if (selectedMeeting?.id === id) setSelectedMeeting(null);
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '-';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hrs > 0) return `${hrs}s ${mins}dk`;
    return `${mins}dk`;
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Toplanti Kaydedici</h1>
          <p className="text-slate-600 mt-1">Teams, Zoom veya Google Meet toplantilarina bot gonderin ve otomatik kaydedin</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadMeetings}
            className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            title="Yenile"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowNewForm(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-medium hover:from-blue-700 hover:to-cyan-700 transition-all shadow-lg shadow-blue-200"
          >
            <Plus className="w-5 h-5" />
            Yeni Toplanti Ekle
          </button>
        </div>
      </div>

      {/* New Meeting Form */}
      {showNewForm && (
        <div className="mb-8 bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
          <h2 className="text-xl font-bold text-slate-900 mb-4">Toplanti Baglantisi Ekle</h2>
          <p className="text-sm text-slate-600 mb-6">
            Toplanti baglanti linkini yapistirin. Bot toplantiya otomatik olarak katilacak ve kaydi baslayacaktir.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Toplanti Linki *</label>
              <input
                type="url"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://teams.microsoft.com/l/meetup-join/..."
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                required
              />
              <p className="mt-1.5 text-xs text-slate-500">Teams, Zoom veya Google Meet linkleri desteklenmektedir</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Toplanti Basligi (Opsiyonel)</label>
              <input
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="Haftalik toplanti, Musteri gorusmesi..."
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              />
            </div>

            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-start gap-2">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting || !meetingUrl.trim()}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Bot Gonderiliyor...
                  </>
                ) : (
                  <>
                    <Video className="w-4 h-4" />
                    Botu Gonder
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => { setShowNewForm(false); setError(''); }}
                className="px-6 py-2.5 text-slate-700 hover:bg-slate-100 rounded-xl font-medium transition-colors"
              >
                Iptal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Meeting List */}
      <div className="grid lg:grid-cols-3 gap-8">
        <div className={`${selectedMeeting ? 'lg:col-span-1' : 'lg:col-span-3'}`}>
          {meetings.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-12 text-center">
              <div className="w-20 h-20 mx-auto bg-blue-100 rounded-2xl flex items-center justify-center mb-4">
                <Monitor className="w-10 h-10 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Henuz toplanti kaydi yok</h3>
              <p className="text-slate-600 mb-6">Bir toplanti linki ekleyerek otomatik kayda baslayabilirsiniz</p>
              <button
                onClick={() => setShowNewForm(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Ilk Toplantinizi Ekleyin
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {meetings.map((meeting) => {
                const statusInfo = statusConfig[meeting.status] || statusConfig.pending;
                const StatusIcon = statusInfo.icon;
                const isActive = ['joining', 'recording'].includes(meeting.status);

                return (
                  <div
                    key={meeting.id}
                    onClick={() => setSelectedMeeting(meeting)}
                    className={`bg-white rounded-xl shadow-sm border p-5 cursor-pointer transition-all hover:shadow-md ${
                      selectedMeeting?.id === meeting.id ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'
                    } ${isActive ? 'animate-pulse-subtle' : ''}`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-900 truncate">{meeting.title || 'Isimsiz Toplanti'}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">{platformLabels[meeting.platform] || meeting.platform}</p>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${statusInfo.color}`}>
                        <StatusIcon className={`w-3.5 h-3.5 ${isActive ? 'animate-spin' : ''}`} />
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(meeting.created_at).toLocaleDateString('tr-TR')}
                      </span>
                      {meeting.duration_seconds && (
                        <span className="flex items-center gap-1">
                          <Video className="w-3.5 h-3.5" />
                          {formatDuration(meeting.duration_seconds)}
                        </span>
                      )}
                      {Array.isArray(meeting.participants) && meeting.participants.length > 0 && (
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {meeting.participants.length} katilimci
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Detail Panel */}
        {selectedMeeting && (
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 sticky top-4">
              {/* Detail Header */}
              <div className="p-6 border-b border-slate-200">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">{selectedMeeting.title || 'Isimsiz Toplanti'}</h2>
                    <p className="text-sm text-slate-600 mt-1">{platformLabels[selectedMeeting.platform]}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedMeeting.recording_url && (
                      <a
                        href={selectedMeeting.recording_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Kaydi Izle"
                      >
                        <ExternalLink className="w-5 h-5" />
                      </a>
                    )}
                    <button
                      onClick={() => handleDelete(selectedMeeting.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Status */}
                {(() => {
                  const statusInfo = statusConfig[selectedMeeting.status] || statusConfig.pending;
                  const StatusIcon = statusInfo.icon;
                  return (
                    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl mt-4 ${statusInfo.color}`}>
                      <StatusIcon className="w-4 h-4" />
                      <span className="font-semibold text-sm">{statusInfo.label}</span>
                    </div>
                  );
                })()}

                {selectedMeeting.error_message && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                    {selectedMeeting.error_message}
                  </div>
                )}
              </div>

              {/* Detail Content */}
              <div className="p-6 space-y-6 max-h-[calc(100vh-280px)] overflow-y-auto">
                {/* Meta Info */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl">
                    <span className="text-xs text-slate-500 block mb-1">Olusturulma</span>
                    <span className="font-semibold text-slate-900 text-sm">
                      {new Date(selectedMeeting.created_at).toLocaleString('tr-TR')}
                    </span>
                  </div>
                  {selectedMeeting.duration_seconds && (
                    <div className="p-4 bg-slate-50 rounded-xl">
                      <span className="text-xs text-slate-500 block mb-1">Sure</span>
                      <span className="font-semibold text-slate-900 text-sm">
                        {formatDuration(selectedMeeting.duration_seconds)}
                      </span>
                    </div>
                  )}
                  {Array.isArray(selectedMeeting.participants) && selectedMeeting.participants.length > 0 && (
                    <div className="p-4 bg-slate-50 rounded-xl">
                      <span className="text-xs text-slate-500 block mb-1">Katilimcilar</span>
                      <span className="font-semibold text-slate-900 text-sm">
                        {selectedMeeting.participants.length} kisi
                      </span>
                    </div>
                  )}
                </div>

                {/* Participants */}
                {Array.isArray(selectedMeeting.participants) && selectedMeeting.participants.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Katilimcilar
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedMeeting.participants.map((p, i) => (
                        <span key={i} className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
                          {p.name || `Katilimci ${i + 1}`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Transcript */}
                {selectedMeeting.transcript && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Transkript
                    </h3>
                    <div className="bg-slate-50 rounded-xl p-4 max-h-80 overflow-y-auto">
                      <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                        {selectedMeeting.transcript}
                      </pre>
                    </div>
                  </div>
                )}

                {/* AI Summary */}
                {selectedMeeting.ai_summary && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-3">AI Ozeti</h3>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                      <p className="text-sm text-slate-700 leading-relaxed">{selectedMeeting.ai_summary}</p>
                    </div>
                  </div>
                )}

                {/* Action Items */}
                {Array.isArray(selectedMeeting.ai_action_items) && selectedMeeting.ai_action_items.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-3">Aksiyon Adimlari</h3>
                    <ul className="space-y-2">
                      {selectedMeeting.ai_action_items.map((item, i) => (
                        <li key={i} className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                          <CheckCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-sm text-slate-700">{item.text}</p>
                            {item.assignee && (
                              <span className="text-xs text-amber-600 font-medium mt-1 inline-block">
                                Sorumlu: {item.assignee}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Meeting URL */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 mb-2">Toplanti Linki</h3>
                  <a
                    href={selectedMeeting.meeting_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:text-blue-800 underline break-all"
                  >
                    {selectedMeeting.meeting_url}
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
