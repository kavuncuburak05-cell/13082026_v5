import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { parseFile } from '../../utils/fileParser';
import {
  Brain,
  Plus,
  FileText,
  ChevronRight,
  Trash2,
  X,
  Sparkles,
  Database,
  Zap,
  Cpu,
  Upload,
  FileSpreadsheet,
  FileType,
  FileJson,
  Loader2,
} from 'lucide-react';

interface TrainedModel {
  id: string;
  name: string;
  description: string;
  provider: string;
  model_identifier: string;
  status: string;
  document_count: number;
  total_chars: number;
  created_at: string;
  updated_at: string;
}

const PROVIDER_OPTIONS = [
  { value: 'auto', label: 'Otomatik (Oncelikli)', icon: Zap },
  { value: 'openai', label: 'OpenAI', icon: Cpu },
  { value: 'gemini', label: 'Google Gemini', icon: Cpu },
  { value: 'groq', label: 'Groq (Llama)', icon: Cpu },
];

const MODEL_MAP: Record<string, string[]> = {
  auto: [''],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo'],
  gemini: ['gemini-1.5-flash-latest', 'gemini-1.5-pro', 'gemini-2.0-flash'],
  groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
};

export default function SaliytcsModels() {
  const navigate = useNavigate();
  const { user, userProfile: profile } = useAuth();
  const [models, setModels] = useState<TrainedModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    system_prompt: '',
    provider: 'auto',
    model_identifier: '',
    temperature: 0.3,
  });
  const [trainingFiles, setTrainingFiles] = useState<File[]>([]);
  const [uploadStatus, setUploadStatus] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const addFiles = (files: FileList | File[]) => {
    const arr = Array.from(files);
    const allowed = arr.filter((f) => {
      const n = f.name.toLowerCase();
      return (
        n.endsWith('.xlsx') ||
        n.endsWith('.xls') ||
        n.endsWith('.docx') ||
        n.endsWith('.pdf') ||
        n.endsWith('.json') ||
        n.endsWith('.csv') ||
        n.endsWith('.txt') ||
        n.endsWith('.md')
      );
    });
    setTrainingFiles((prev) => [...prev, ...allowed]);
  };

  const removeFile = (idx: number) => {
    setTrainingFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetCreateForm = () => {
    setShowCreate(false);
    setForm({
      name: '',
      description: '',
      system_prompt: '',
      provider: 'auto',
      model_identifier: '',
      temperature: 0.3,
    });
    setTrainingFiles([]);
    setUploadStatus('');
  };

  useEffect(() => {
    if (user) loadModels();
  }, [user]);

  const loadModels = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('saliytcs_models')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setModels(data || []);
    } catch (err) {
      console.error('Load models error', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!user) {
      alert('Oturum bulunamadi, lutfen tekrar giris yapin');
      return;
    }
    if (!profile?.tenant_id) {
      alert('Tenant bilgisi bulunamadi, yonetici ile iletisime gecin');
      return;
    }
    if (!form.name.trim()) {
      alert('Lutfen model adi girin');
      return;
    }
    try {
      setSaving(true);
      setUploadStatus('Model olusturuluyor...');
      const { data, error } = await supabase
        .from('saliytcs_models')
        .insert({
          tenant_id: profile.tenant_id,
          user_id: user.id,
          name: form.name.trim(),
          description: form.description.trim(),
          system_prompt: form.system_prompt.trim(),
          provider: form.provider,
          model_identifier: form.model_identifier,
          temperature: form.temperature,
          status: 'draft',
        })
        .select()
        .maybeSingle();
      if (error) throw error;

      if (data && trainingFiles.length > 0) {
        const rows: Array<{
          model_id: string;
          tenant_id: string;
          user_id: string;
          title: string;
          content: string;
          source_type: string;
          metadata: Record<string, unknown>;
        }> = [];

        for (let i = 0; i < trainingFiles.length; i++) {
          const file = trainingFiles[i];
          setUploadStatus(`${file.name} isleniyor... (${i + 1}/${trainingFiles.length})`);
          try {
            const parsed = await parseFile(file, {
              tenantId: profile?.tenant_id,
              userId: user?.id,
              context: 'saliytcs_model_training',
            });
            for (const p of parsed) {
              if (!p.content.trim()) continue;
              rows.push({
                model_id: data.id,
                tenant_id: profile.tenant_id,
                user_id: user.id,
                title: p.title,
                content: p.content,
                source_type: p.sourceType,
                metadata: { originalFileName: file.name, size: file.size },
              });
            }
          } catch (err) {
            console.error(`Parse failed for ${file.name}`, err);
          }
        }

        if (rows.length > 0) {
          setUploadStatus(`${rows.length} dokuman kaydediliyor...`);
          const CHUNK = 20;
          for (let i = 0; i < rows.length; i += CHUNK) {
            const batch = rows.slice(i, i + CHUNK);
            const { error: insErr } = await supabase
              .from('saliytcs_model_documents')
              .insert(batch);
            if (insErr) throw insErr;
          }
          setUploadStatus('Model egitim durumu guncelleniyor...');
          await supabase
            .from('saliytcs_models')
            .update({ status: 'ready' })
            .eq('id', data.id);
        }
      }

      resetCreateForm();
      if (data) navigate(`/saliytcs/models/${data.id}`);
    } catch (err: any) {
      alert('Model olusturulamadi: ' + (err?.message || ''));
    } finally {
      setSaving(false);
      setUploadStatus('');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bu modeli ve tum egitim verilerini silmek istediginizden emin misiniz?')) return;
    try {
      const { error } = await supabase.from('saliytcs_models').delete().eq('id', id);
      if (error) throw error;
      setModels((prev) => prev.filter((m) => m.id !== id));
    } catch (err: any) {
      alert('Silinemedi: ' + (err?.message || ''));
    }
  };

  const totalDocs = models.reduce((s, m) => s + (m.document_count || 0), 0);
  const totalChars = models.reduce((s, m) => s + (m.total_chars || 0), 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-teal-50/30 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-start justify-between mb-8 gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/30">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-slate-900">LLM Egitim Merkezi</h1>
            </div>
            <p className="text-slate-600 ml-14">
              Kampanya ve urun verilerinizi yukleyin, ozel analiz modelleri olusturun
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/saliytcs/analyze')}
              className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 font-medium flex items-center gap-2 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              Analiz Yap
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-xl hover:shadow-lg hover:shadow-teal-500/30 font-medium flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Yeni Model
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <StatCard icon={Brain} label="Toplam Model" value={models.length} color="teal" />
          <StatCard icon={FileText} label="Egitim Dokumani" value={totalDocs} color="sky" />
          <StatCard
            icon={Database}
            label="Toplam Karakter"
            value={totalChars.toLocaleString('tr-TR')}
            color="emerald"
          />
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
            <div className="w-10 h-10 border-2 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : models.length === 0 ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
            <Brain className="w-14 h-14 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Henuz egitilmis bir model yok
            </h3>
            <p className="text-slate-500 mb-6 max-w-md mx-auto">
              Kampanya verilerinizi yukleyerek analiz modelinizi olusturun. Olusturdugunuz model, cagri
              metinlerini egitim verilerinize gore analiz edecektir.
            </p>
            <button
              onClick={() => setShowCreate(true)}
              className="px-5 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-xl font-medium inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Ilk Modelinizi Olusturun
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {models.map((m) => (
              <div
                key={m.id}
                className="group bg-white rounded-2xl border border-slate-200 hover:border-teal-300 hover:shadow-xl hover:shadow-teal-500/10 transition-all overflow-hidden"
              >
                <div
                  onClick={() => navigate(`/saliytcs/models/${m.id}`)}
                  className="cursor-pointer p-5"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-teal-50 flex items-center justify-center">
                      <Brain className="w-5 h-5 text-teal-600" />
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                  <h3 className="font-semibold text-slate-900 mb-1 truncate">{m.name}</h3>
                  <p className="text-sm text-slate-500 line-clamp-2 min-h-[2.5rem]">
                    {m.description || 'Aciklama yok'}
                  </p>
                  <div className="flex items-center gap-3 mt-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      {m.document_count} dokuman
                    </span>
                    <span className="flex items-center gap-1">
                      <Database className="w-3.5 h-3.5" />
                      {(m.total_chars || 0).toLocaleString('tr-TR')} krkt
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                      {m.provider}
                    </span>
                    {m.model_identifier && (
                      <span className="text-slate-400 truncate">{m.model_identifier}</span>
                    )}
                  </div>
                </div>
                <div className="flex border-t border-slate-100">
                  <button
                    onClick={() => navigate(`/saliytcs/models/${m.id}`)}
                    className="flex-1 px-3 py-2.5 text-sm font-medium text-teal-600 hover:bg-teal-50 flex items-center justify-center gap-1"
                  >
                    Yonet <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(m.id)}
                    className="px-3 py-2.5 text-slate-400 hover:bg-red-50 hover:text-red-600 border-l border-slate-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center">
                  <Brain className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-lg font-semibold text-slate-900">Yeni Egitim Modeli</h2>
              </div>
              <button
                onClick={resetCreateForm}
                className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <Field label="Model Adi" required>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Orn: X Kampanyasi Analiz Modeli"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </Field>
              <Field label="Aciklama">
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  placeholder="Bu modelin neyi analiz ettigini kisaca aciklayin"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                />
              </Field>
              <Field
                label="Sistem Istemi (opsiyonel)"
                hint="Modele ozel talimatlar. Bos birakilirsa standart analiz istemi kullanilir."
              >
                <textarea
                  value={form.system_prompt}
                  onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
                  rows={3}
                  placeholder="Orn: Sen bir X kampanyasi uzmani degerlendirici..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none font-mono text-sm"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Saglayici">
                  <select
                    value={form.provider}
                    onChange={(e) =>
                      setForm({ ...form, provider: e.target.value, model_identifier: '' })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {PROVIDER_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Model">
                  <select
                    value={form.model_identifier}
                    onChange={(e) => setForm({ ...form, model_identifier: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {(MODEL_MAP[form.provider] || ['']).map((m) => (
                      <option key={m} value={m}>
                        {m || 'Varsayilan'}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label={`Temperature: ${form.temperature.toFixed(2)}`}>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })}
                  className="w-full accent-teal-600"
                />
              </Field>

              <Field
                label="Egitim Dosyalari"
                hint="Excel, Word, PDF, CSV, JSON veya TXT dosyalari yukleyin. Model bu dosyalarin tum icerigini ogrenir ve analiz sirasinda baglam olarak kullanir."
              >
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
                  }}
                  className={`block border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                    dragActive
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-slate-200 hover:border-teal-400 hover:bg-teal-50/40'
                  }`}
                >
                  <input
                    type="file"
                    multiple
                    accept=".xlsx,.xls,.docx,.pdf,.json,.csv,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) addFiles(e.target.files);
                      e.currentTarget.value = '';
                    }}
                  />
                  <Upload className="w-8 h-8 text-teal-500 mx-auto mb-2" />
                  <div className="text-sm font-semibold text-slate-700">
                    Dosyalari buraya birakin veya tiklayarak secin
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    XLSX, XLS, DOCX, PDF, CSV, JSON, TXT, MD desteklenir - coklu secim
                  </div>
                </label>

                {trainingFiles.length > 0 && (
                  <div className="mt-3 border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
                    {trainingFiles.map((f, i) => {
                      const n = f.name.toLowerCase();
                      const Icon = n.endsWith('.xlsx') || n.endsWith('.xls') || n.endsWith('.csv')
                        ? FileSpreadsheet
                        : n.endsWith('.pdf')
                        ? FileType
                        : n.endsWith('.json')
                        ? FileJson
                        : FileText;
                      const iconColor =
                        n.endsWith('.xlsx') || n.endsWith('.xls') || n.endsWith('.csv')
                          ? 'text-emerald-600'
                          : n.endsWith('.pdf')
                          ? 'text-red-600'
                          : n.endsWith('.docx')
                          ? 'text-sky-600'
                          : n.endsWith('.json')
                          ? 'text-amber-600'
                          : 'text-slate-600';
                      return (
                        <div
                          key={`${f.name}-${i}`}
                          className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50"
                        >
                          <Icon className={`w-4 h-4 ${iconColor} flex-shrink-0`} />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm text-slate-700 truncate">{f.name}</div>
                            <div className="text-xs text-slate-400">
                              {(f.size / 1024).toLocaleString('tr-TR', {
                                maximumFractionDigits: 1,
                              })}{' '}
                              KB
                            </div>
                          </div>
                          <button
                            onClick={() => removeFile(i)}
                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                            type="button"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {uploadStatus && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {uploadStatus}
                  </div>
                )}
              </Field>
            </div>
            <div className="flex gap-2 p-5 border-t border-slate-100">
              <button
                onClick={resetCreateForm}
                disabled={saving}
                className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 font-medium disabled:opacity-50"
              >
                Iptal
              </button>
              <button
                onClick={handleCreate}
                disabled={saving}
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-lg hover:shadow-lg font-medium disabled:opacity-50"
              >
                {saving
                  ? uploadStatus || 'Olusturuluyor...'
                  : trainingFiles.length > 0
                  ? `Olustur ve ${trainingFiles.length} Dosya ile Egit`
                  : 'Olustur ve Egit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: any;
  label: string;
  value: number | string;
  color: string;
}) {
  const colors: Record<string, string> = {
    teal: 'from-teal-500 to-emerald-600 shadow-teal-500/30',
    sky: 'from-sky-500 to-blue-600 shadow-sky-500/30',
    emerald: 'from-emerald-500 to-teal-600 shadow-emerald-500/30',
  };
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
      <div
        className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colors[color]} flex items-center justify-center shadow-lg`}
      >
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <div className="text-2xl font-bold text-slate-900">{value}</div>
        <div className="text-xs text-slate-500">{label}</div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: 'Taslak', cls: 'bg-slate-100 text-slate-600' },
    ready: { label: 'Hazir', cls: 'bg-emerald-100 text-emerald-700' },
    training: { label: 'Egitiliyor', cls: 'bg-amber-100 text-amber-700' },
  };
  const v = map[status] || map.draft;
  return (
    <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${v.cls}`}>
      {v.label.toUpperCase()}
    </span>
  );
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}
