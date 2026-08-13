import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  Film,
  Play,
  Search,
  Filter,
  Star,
  Clock,
  User,
  X,
  ChevronLeft,
  ChevronRight,
  Save,
  CheckCircle,
  FileText,
  Download,
} from 'lucide-react';

interface Recording {
  id: string;
  title: string;
  duration_seconds: number;
  file_size_bytes: number;
  storage_path: string;
  status: string;
  created_at: string;
  user_id: string;
  tenant_id: string;
  user_profiles?: {
    full_name: string;
    email: string;
  };
}

interface Criteria {
  id: string;
  name: string;
  description: string;
  max_score: number;
  weight: number;
  sort_order: number;
}

interface Evaluation {
  id: string;
  recording_id: string;
  criteria_id: string;
  score: number;
  notes: string;
}

interface AggregateEvaluation {
  average_score: number;
  total_criteria: number;
}

function formatDuration(seconds: number | null | undefined): string {
  if (!seconds) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return '0.00';
  return (bytes / (1024 * 1024)).toFixed(2);
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('tr-TR');
}

export default function Library() {
  const { user, userProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [filteredRecordings, setFilteredRecordings] = useState<Recording[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [showPlayer, setShowPlayer] = useState(false);
  const [criteria, setCriteria] = useState<Criteria[]>([]);
  const [evaluations, setEvaluations] = useState<Map<string, number>>(() => new Map());
  const [evaluationNotes, setEvaluationNotes] = useState<Map<string, string>>(() => new Map());
  const [savingEvaluation, setSavingEvaluation] = useState(false);
  const [aggregateEvaluation, setAggregateEvaluation] = useState<AggregateEvaluation | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [filterUser, setFilterUser] = useState<string>('');
  const [filterEvaluated, setFilterEvaluated] = useState<'all' | 'evaluated' | 'not-evaluated'>('all');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');
  const [uniqueUsers, setUniqueUsers] = useState<Array<{ id: string; name: string }>>([]);

  // Fetch recordings
  useEffect(() => {
    if (!user || !userProfile) return;

    const fetchRecordings = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('screen_recordings')
          .select('*, user_profiles!screen_recordings_user_id_fkey(full_name, email)')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('status', 'completed')
          .order('created_at', { ascending: false });

        if (error) throw error;
        setRecordings(data || []);

        // Extract unique users for filter
        const users = Array.from(
          new Map(
            (data || []).map((r) => [
              r.user_id,
              { id: r.user_id, name: r.user_profiles?.full_name || r.user_profiles?.email || 'Unknown' },
            ])
          ).values()
        );
        setUniqueUsers(users);
      } catch (error) {
        console.error('Error fetching recordings:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecordings();
  }, [user, userProfile]);

  // Auto-open recording from query param
  useEffect(() => {
    const rid = searchParams.get('recording');
    if (rid && recordings.length > 0) {
      const rec = recordings.find(r => r.id === rid);
      if (rec) openPlayer(rec);
    }
  }, [searchParams, recordings]);

  // Fetch quality criteria
  useEffect(() => {
    if (!userProfile) return;

    const fetchCriteria = async () => {
      try {
        const { data, error } = await supabase
          .from('recording_quality_criteria')
          .select('*')
          .eq('tenant_id', userProfile.tenant_id)
          .eq('is_active', true)
          .order('sort_order');

        if (error) throw error;
        setCriteria(data || []);
      } catch (error) {
        console.error('Error fetching criteria:', error);
      }
    };

    fetchCriteria();
  }, [userProfile]);

  // Filter recordings
  useEffect(() => {
    let filtered = recordings;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter((r) =>
        r.title.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // User filter
    if (filterUser) {
      filtered = filtered.filter((r) => r.user_id === filterUser);
    }

    // Date range filter
    if (filterStartDate) {
      filtered = filtered.filter((r) => new Date(r.created_at) >= new Date(filterStartDate));
    }
    if (filterEndDate) {
      const endDate = new Date(filterEndDate);
      endDate.setHours(23, 59, 59, 999);
      filtered = filtered.filter((r) => new Date(r.created_at) <= endDate);
    }

    // Evaluated filter
    if (filterEvaluated !== 'all') {
      // This filter would need to check evaluations - simplified for now
      // In a real app, you'd filter based on actual evaluation data
    }

    setFilteredRecordings(filtered);
  }, [recordings, searchTerm, filterUser, filterEvaluated, filterStartDate, filterEndDate]);

  // Fetch evaluations when a recording is selected
  useEffect(() => {
    if (!selectedRecording || !userProfile) return;

    const fetchEvaluations = async () => {
      try {
        const { data: evals, error } = await supabase
          .from('recording_evaluations')
          .select('*')
          .eq('recording_id', selectedRecording.id);

        if (error) throw error;

        const evalMap = new Map<string, number>();
        const notesMap = new Map<string, string>();
        evals?.forEach((e) => {
          evalMap.set(e.criteria_id, e.score);
          notesMap.set(e.criteria_id, e.notes || '');
        });

        setEvaluations(evalMap);
        setEvaluationNotes(notesMap);

        // Calculate aggregate
        if (criteria.length > 0) {
          let totalWeightedScore = 0;
          let totalWeight = 0;
          let scoredCount = 0;

          criteria.forEach((c) => {
            if (evalMap.has(c.id)) {
              const score = evalMap.get(c.id) || 0;
              totalWeightedScore += (score / c.max_score) * c.weight;
              totalWeight += c.weight;
              scoredCount++;
            }
          });

          setAggregateEvaluation({
            average_score: totalWeight > 0 ? Math.round((totalWeightedScore / totalWeight) * 100) : 0,
            total_criteria: scoredCount,
          });
        }
      } catch (error) {
        console.error('Error fetching evaluations:', error);
      }
    };

    fetchEvaluations();
  }, [selectedRecording, userProfile, criteria]);

  useEffect(() => {
    if (!selectedRecording || !userProfile) {
      setTranscript(null);
      return;
    }
    const fetchTranscript = async () => {
      setLoadingTranscript(true);
      try {
        const { data } = await supabase
          .from('recording_ai_analyses')
          .select('transcript')
          .eq('recording_id', selectedRecording.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        setTranscript(data?.transcript || null);
      } catch {
        setTranscript(null);
      } finally {
        setLoadingTranscript(false);
      }
    };
    fetchTranscript();
  }, [selectedRecording, userProfile]);

  // Generate signed URL and open player
  const openPlayer = useCallback(async (recording: Recording) => {
    try {
      setSelectedRecording(recording);
      const { data, error } = await supabase.storage
        .from('screen-recordings')
        .createSignedUrl(recording.storage_path, 900);

      if (error) throw error;
      setVideoUrl(data.signedUrl);
      setShowPlayer(true);
    } catch (error) {
      console.error('Error generating signed URL:', error);
      alert('Video yüklenemedi. Lütfen tekrar deneyin.');
    }
  }, []);

  const handleDownload = useCallback(async (recording: Recording, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const { data, error } = await supabase.storage
        .from('screen-recordings')
        .createSignedUrl(recording.storage_path, 300, { download: true });

      if (error) throw error;

      const a = document.createElement('a');
      a.href = data.signedUrl;
      a.download = `${recording.title || 'kayit'}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error downloading recording:', error);
      alert('İndirme başarısız oldu. Lütfen tekrar deneyin.');
    }
  }, []);

  // Save evaluation
  const handleSaveEvaluation = useCallback(async () => {
    if (!selectedRecording || !user || !userProfile) return;

    try {
      setSavingEvaluation(true);

      const updates = Array.from(evaluations.entries()).map(([criteriaId, score]) => ({
        tenant_id: userProfile.tenant_id,
        recording_id: selectedRecording.id,
        criteria_id: criteriaId,
        evaluator_id: user.id,
        score,
        notes: evaluationNotes.get(criteriaId) || '',
      }));

      const { error } = await supabase.from('recording_evaluations').upsert(updates, {
        onConflict: 'recording_id,criteria_id,evaluator_id',
      });

      if (error) throw error;
      alert('Değerlendirme kaydedildi!');
    } catch (error) {
      console.error('Error saving evaluation:', error);
      alert('Değerlendirme kaydedilirken hata oluştu.');
    } finally {
      setSavingEvaluation(false);
    }
  }, [selectedRecording, user, userProfile, evaluations, evaluationNotes]);

  // Update score
  const handleScoreChange = (criteriaId: string, score: number) => {
    const newEvals = new Map(evaluations);
    newEvals.set(criteriaId, score);
    setEvaluations(newEvals);
  };

  // Update notes
  const handleNotesChange = (criteriaId: string, notes: string) => {
    const newNotes = new Map(evaluationNotes);
    newNotes.set(criteriaId, notes);
    setEvaluationNotes(newNotes);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Film className="w-8 h-8 text-blue-600" />
          <h1 className="text-3xl font-bold text-slate-900">Kayıt Kütüphanesi</h1>
        </div>
        <p className="text-slate-600">Tüm tamamlanan ekran kayıtlarını görüntüleyin ve değerlendirin</p>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-8">
        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Başlığa göre ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Kullanıcı
            </label>
            <select
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Tümü</option>
              {uniqueUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Başlangıç Tarihi</label>
            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Bitiş Tarihi</label>
            <input
              type="date"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Durum</label>
            <select
              value={filterEvaluated}
              onChange={(e) => setFilterEvaluated(e.target.value as any)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Tümü</option>
              <option value="evaluated">Değerlendirildi</option>
              <option value="not-evaluated">Değerlendirilmedi</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="mb-4 text-slate-600">
        <p>{filteredRecordings.length} kayıt bulundu</p>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : filteredRecordings.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow-md">
          <Film className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-600 text-lg">Kayıt bulunamadı</p>
        </div>
      ) : (
        /* Grid of Recording Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRecordings.map((recording) => {
            const recordedBy = recording.user_profiles?.full_name || recording.user_profiles?.email || 'Bilinmiyor';
            return (
              <div
                key={recording.id}
                className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow cursor-pointer group"
                onClick={() => openPlayer(recording)}
              >
                {/* Thumbnail / Video Icon */}
                <div className="relative bg-gradient-to-br from-slate-200 to-slate-300 aspect-video flex items-center justify-center overflow-hidden">
                  <Film className="w-12 h-12 text-slate-400" />
                  <button className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all">
                    <Play className="w-12 h-12 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                </div>

                {/* Card Content */}
                <div className="p-4">
                  {/* Title */}
                  <h3 className="font-semibold text-slate-900 mb-2 line-clamp-2 text-sm">
                    {recording.title}
                  </h3>

                  {/* Meta Information */}
                  <div className="space-y-2 mb-4 text-xs text-slate-600">
                    {/* Recorded By */}
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-slate-400" />
                      <span className="truncate">{recordedBy}</span>
                    </div>

                    {/* Date */}
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">📅</span>
                      <span>{formatDate(recording.created_at)}</span>
                    </div>

                    {/* Duration */}
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span>{formatDuration(recording.duration_seconds)}</span>
                    </div>

                    {/* File Size */}
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">💾</span>
                      <span>{formatFileSize(recording.file_size_bytes)} MB</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                      <CheckCircle className="w-3 h-3" />
                      Tamamlandı
                    </span>
                    <button
                      onClick={(e) => handleDownload(recording, e)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Videoyu İndir"
                    >
                      <Download className="w-3.5 h-3.5" />
                      İndir
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Player Modal */}
      {showPlayer && selectedRecording && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900 flex-1 truncate">
                {selectedRecording.title}
              </h2>
              <button
                onClick={() => {
                  setShowPlayer(false);
                  setSelectedRecording(null);
                  setVideoUrl('');
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6">
                {/* Video Player */}
                <div className="lg:col-span-2">
                  <div className="bg-black rounded-lg overflow-hidden">
                    {videoUrl && (
                      <video
                        src={videoUrl}
                        controls
                        className="w-full h-auto max-h-[500px]"
                      />
                    )}
                  </div>
                  <div className="mt-4 flex items-start justify-between">
                    <div className="text-sm text-slate-600 space-y-2">
                    <p>
                      <span className="font-medium">Kayıt Yapan:</span> {selectedRecording.user_profiles?.full_name || 'Bilinmiyor'}
                    </p>
                    <p>
                      <span className="font-medium">Tarih:</span> {formatDate(selectedRecording.created_at)}
                    </p>
                    <p>
                      <span className="font-medium">Süre:</span> {formatDuration(selectedRecording.duration_seconds)}
                    </p>
                    <p>
                      <span className="font-medium">Dosya Boyutu:</span> {formatFileSize(selectedRecording.file_size_bytes)} MB
                    </p>
                    </div>
                    <button
                      onClick={() => handleDownload(selectedRecording)}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      Videoyu İndir
                    </button>
                  </div>

                  {/* Transcript Section */}
                  <div className="mt-6 border border-slate-200 rounded-lg">
                    <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50 rounded-t-lg">
                      <FileText className="w-4 h-4 text-slate-600" />
                      <h4 className="text-sm font-semibold text-slate-700">Konuşma Transkripti</h4>
                    </div>
                    <div className="p-4 max-h-60 overflow-y-auto">
                      {loadingTranscript ? (
                        <p className="text-xs text-slate-500 italic">Yükleniyor...</p>
                      ) : transcript ? (
                        <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">{transcript}</pre>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          Henüz transkript oluşturulmamış. AI Analizi çalıştırdığınızda otomatik oluşturulacaktır.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Evaluation Panel */}
                <div className="lg:col-span-1">
                  <div className="bg-slate-50 rounded-lg p-4">
                    <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                      <Star className="w-5 h-5 text-amber-500" />
                      Değerlendirme
                    </h3>

                    {/* Progress */}
                    {aggregateEvaluation && (
                      <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                        <p className="text-sm font-medium text-blue-900">
                          {aggregateEvaluation.total_criteria} / {criteria.length} kriterium
                        </p>
                        {aggregateEvaluation.average_score > 0 && (
                          <p className="text-sm text-blue-700 mt-1">
                            Ortalama: <span className="font-bold">{aggregateEvaluation.average_score}%</span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Criteria */}
                    <div className="space-y-4 max-h-80 overflow-y-auto">
                      {criteria.map((c) => {
                        const score = evaluations.get(c.id) || 0;
                        const notes = evaluationNotes.get(c.id) || '';
                        return (
                          <div key={c.id} className="border border-slate-200 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-2">
                              <label className="text-sm font-medium text-slate-700">{c.name}</label>
                              <span className="text-xs text-slate-500">Ağırlık: {c.weight}</span>
                            </div>
                            {c.description && (
                              <p className="text-xs text-slate-600 mb-2">{c.description}</p>
                            )}
                            <div className="mb-2">
                              <input
                                type="range"
                                min="0"
                                max={c.max_score}
                                value={score}
                                onChange={(e) => handleScoreChange(c.id, parseInt(e.target.value))}
                                className="w-full h-2 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600"
                              />
                              <div className="flex justify-between text-xs text-slate-500 mt-1">
                                <span>0</span>
                                <span className="font-semibold text-slate-700">{score}</span>
                                <span>{c.max_score}</span>
                              </div>
                            </div>
                            <textarea
                              placeholder="Notlar..."
                              value={notes}
                              onChange={(e) => handleNotesChange(c.id, e.target.value)}
                              className="w-full text-xs px-2 py-1 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                              rows={2}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Save Button */}
                    <button
                      onClick={handleSaveEvaluation}
                      disabled={savingEvaluation}
                      className="w-full mt-4 flex items-center justify-center gap-2 bg-blue-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      {savingEvaluation ? 'Kaydediliyor...' : 'Değerlendirmeyi Kaydet'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
