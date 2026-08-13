import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { parseFile } from '../../utils/fileParser';
import {
  ArrowLeft,
  Brain,
  FileText,
  Upload,
  Plus,
  Trash2,
  Save,
  Sparkles,
  X,
  CheckCircle,
  Database,
  Calendar,
  FileJson,
  FileSpreadsheet,
  FileType,
  Loader2,
} from 'lucide-react';

interface TrainedModel {
  id: string;
  name: string;
  description: string;
  system_prompt: string;
  provider: string;
  model_identifier: string;
  temperature: number;
  status: string;
  document_count: number;
  total_chars: number;
}

interface TrainingDoc {
  id: string;
  title: string;
  content: string;
  source_type: string;
  metadata: any;
  created_at: string;
}

export default function SaliytcsModelDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, userProfile: profile } = useAuth();
  const [model, setModel] = useState<TrainedModel | null>(null);
  const [docs, setDocs] = useState<TrainingDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddDoc, setShowAddDoc] = useState(false);
  const [viewDoc, setViewDoc] = useState<TrainingDoc | null>(null);
  const [form, setForm] = useState({
    title: '',
    content: '',
    source_type: 'campaign',
  });

  useEffect(() => {
    if (user && id) loadData();
  }, [user, id]);

  const loadData = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const [mRes, dRes] = await Promise.all([
        supabase.from('saliytcs_models').select('*').eq('id', id).maybeSingle(),
        supabase
          .from('saliytcs_model_documents')
          .select('*')
          .eq('model_id', id)
          .order('created_at', { ascending: false }),
      ]);
      if (mRes.error) throw mRes.error;
      setModel(mRes.data);
      setDocs(dRes.data || []);
    } catch (err) {
      console.error('Load detail error', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveModel = async () => {
    if (!model) return;
    try {
      setSaving(true);
      const { error } = await supabase
        .from('saliytcs_models')
        .update({
          name: model.name,
          description: model.description,
          system_prompt: model.system_prompt,
          temperature: model.temperature,
        })
        .eq('id', model.id);
      if (error) throw error;
    } catch (err: any) {
      alert('Kaydedilemedi: ' + (err?.message || ''));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkReady = async () => {
    if (!model) return;
    if (docs.length === 0) {
      alert('En az bir egitim dokumani ekleyin');
      return;
    }
    try {
      const { error } = await supabase
        .from('saliytcs_models')
        .update({ status: 'ready' })
        .eq('id', model.id);
      if (error) throw error;
      setModel({ ...model, status: 'ready' });
    } catch (err: any) {
      alert('Hata: ' + (err?.message || ''));
    }
  };

  const handleAddDoc = async () => {
    if (!user || !profile?.tenant_id || !id) return;
    if (!form.title.trim() || !form.content.trim()) {
      alert('Baslik ve icerik gerekli');
      return;
    }
    try {
      const { error } = await supabase.from('saliytcs_model_documents').insert({
        model_id: id,
        tenant_id: profile.tenant_id,
        user_id: user.id,
        title: form.title.trim(),
        content: form.content.trim(),
        source_type: form.source_type,
      });
      if (error) throw error;
      setForm({ title: '', content: '', source_type: 'campaign' });
      setShowAddDoc(false);
      loadData();
    } catch (err: any) {
      alert('Eklenemedi: ' + (err?.message || ''));
    }
  };

  const [uploadProgress, setUploadProgress] = useState<string>('');

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!user || !profile?.tenant_id || !id) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    try {
      const rows: Array<{
        model_id: string;
        tenant_id: string;
        user_id: string;
        title: string;
        content: string;
        source_type: string;
        metadata: Record<string, unknown>;
      }> = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgress(`${file.name} isleniyor... (${i + 1}/${files.length})`);
        try {
          const parsed = await parseFile(file, {
            tenantId: profile?.tenant_id,
            userId: user?.id,
            context: 'saliytcs_model_detail',
          });
          for (const p of parsed) {
            if (!p.content.trim()) continue;
            rows.push({
              model_id: id,
              tenant_id: profile.tenant_id,
              user_id: user.id,
              title: p.title,
              content: p.content,
              source_type: p.sourceType,
              metadata: { originalFileName: file.name, size: file.size },
            });
          }
        } catch (err: any) {
          console.error(`Parse failed for ${file.name}`, err);
          alert(`${file.name} islenemedi: ${err?.message || 'Bilinmeyen hata'}`);
        }
      }

      if (rows.length > 0) {
        setUploadProgress(`${rows.length} dokuman kaydediliyor...`);
        const CHUNK = 20;
        for (let i = 0; i < rows.length; i += CHUNK) {
          const batch = rows.slice(i, i + CHUNK);
          const { error } = await supabase.from('saliytcs_model_documents').insert(batch);
          if (error) throw error;
        }
        await loadData();
      }
    } catch (err: any) {
      alert('Yukleme hatasi: ' + (err?.message || ''));
    } finally {
      setUploadProgress('');
      e.target.value = '';
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    if (!confirm('Dokumani silmek istediginizden emin misiniz?')) return;
    try {
      const { error } = await supabase.from('saliytcs_model_documents').delete().eq('id', docId);
      if (error) throw error;
      setDocs((p) => p.filter((d) => d.id !== docId));
    } catch (err: any) {
      alert('Silinemedi: ' + (err?.message || ''));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!model) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <p className="text-slate-600 mb-4">Model bulunamadi</p>
          <button
            onClick={() => navigate('/saliytcs/models')}
            className="text-teal-600 hover:underline"
          >
            Geri don
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-teal-50/30 p-6">
      <div className="max-w-6xl mx-auto">
        <button
          onClick={() => navigate('/saliytcs/models')}
          className="flex items-center gap-2 text-slate-600 hover:text-teal-600 mb-5 font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Modellere Don
        </button>

        <div className="bg-white rounded-2xl p-6 mb-6 border border-slate-200 shadow-sm">
          <div className="flex items-start gap-4 mb-5">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/30 flex-shrink-0">
              <Brain className="w-7 h-7 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <input
                value={model.name}
                onChange={(e) => setModel({ ...model, name: e.target.value })}
                className="text-2xl font-bold text-slate-900 bg-transparent w-full border-b border-transparent hover:border-slate-200 focus:border-teal-500 focus:outline-none pb-1"
              />
              <textarea
                value={model.description}
                onChange={(e) => setModel({ ...model, description: e.target.value })}
                rows={2}
                placeholder="Aciklama"
                className="w-full text-sm text-slate-600 bg-transparent resize-none mt-1 focus:outline-none"
              />
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <button
                onClick={handleSaveModel}
                disabled={saving}
                className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 text-sm font-medium flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Kaydediliyor' : 'Kaydet'}
              </button>
              {model.status !== 'ready' && (
                <button
                  onClick={handleMarkReady}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg text-sm font-medium flex items-center gap-2 shadow-sm"
                >
                  <CheckCircle className="w-4 h-4" /> Yayinla
                </button>
              )}
              <button
                onClick={() => navigate(`/saliytcs/analyze?model=${model.id}`)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Test Et
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
            <MiniStat label="Durum" value={statusLabel(model.status)} />
            <MiniStat label="Dokuman" value={String(model.document_count)} />
            <MiniStat label="Karakter" value={(model.total_chars || 0).toLocaleString('tr-TR')} />
            <MiniStat label="Saglayici" value={model.provider} />
          </div>

          <div className="mt-5">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Sistem Istemi
            </label>
            <textarea
              value={model.system_prompt}
              onChange={(e) => setModel({ ...model, system_prompt: e.target.value })}
              rows={4}
              placeholder="Modele ozel talimatlar. Bos birakilirsa standart analiz istemi kullanilir."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono text-sm resize-none"
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <div>
              <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-teal-600" />
                Egitim Dokumanlari
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Excel, Word, PDF, JSON, CSV veya TXT dosyalari yukleyin; model bu icerikle egitilir
              </p>
            </div>
            <div className="flex gap-2">
              <label className="px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-2">
                {uploadProgress ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                {uploadProgress || 'Dosya Yukle'}
                <input
                  type="file"
                  multiple
                  accept=".xlsx,.xls,.docx,.pdf,.json,.txt,.csv,.md"
                  className="hidden"
                  onChange={handleFiles}
                  disabled={!!uploadProgress}
                />
              </label>
              <button
                onClick={() => setShowAddDoc(true)}
                className="px-3 py-2 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-lg text-sm font-medium flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Dokuman Ekle
              </button>
            </div>
          </div>

          {docs.length === 0 ? (
            <div className="p-12 text-center">
              <FileJson className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-medium mb-1">
                Henuz egitim dokumani yok
              </p>
              <p className="text-sm text-slate-500">
                Kampanya bilgileri, urun katalogu, SOP'lar veya ozel metin ekleyin
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {docs.map((d) => (
                <div
                  key={d.id}
                  className="p-4 hover:bg-slate-50 flex items-center gap-3 group"
                >
                  <div className="w-10 h-10 rounded-lg bg-teal-50 flex items-center justify-center flex-shrink-0">
                    {d.source_type === 'excel' ? (
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                    ) : d.source_type === 'pdf' ? (
                      <FileType className="w-5 h-5 text-red-600" />
                    ) : d.source_type === 'word' ? (
                      <FileText className="w-5 h-5 text-sky-600" />
                    ) : d.source_type === 'json' ? (
                      <FileJson className="w-5 h-5 text-amber-600" />
                    ) : (
                      <FileText className="w-5 h-5 text-teal-600" />
                    )}
                  </div>
                  <button
                    onClick={() => setViewDoc(d)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="font-medium text-slate-900 truncate">{d.title}</div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                      <span className="flex items-center gap-1">
                        <Database className="w-3 h-3" /> {d.content.length.toLocaleString('tr-TR')} krkt
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(d.created_at).toLocaleDateString('tr-TR')}
                      </span>
                      <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-medium">
                        {d.source_type}
                      </span>
                    </div>
                  </button>
                  <button
                    onClick={() => handleDeleteDoc(d.id)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showAddDoc && (
        <Modal
          title="Egitim Dokumani Ekle"
          onClose={() => setShowAddDoc(false)}
          footer={
            <>
              <button
                onClick={() => setShowAddDoc(false)}
                className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 font-medium"
              >
                Iptal
              </button>
              <button
                onClick={handleAddDoc}
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-lg font-medium"
              >
                Ekle
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {['campaign', 'product', 'script', 'faq', 'policy', 'manual'].map((t) => (
                <button
                  key={t}
                  onClick={() => setForm({ ...form, source_type: t })}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    form.source_type === t
                      ? 'bg-teal-50 border-teal-500 text-teal-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Baslik</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Dokuman basligi"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Icerik</label>
              <textarea
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={10}
                placeholder="Kampanya bilgisi, urun detayi, sikca sorulan sorular, satis scripti vb."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono text-sm resize-none"
              />
              <p className="text-xs text-slate-500 mt-1">
                {form.content.length.toLocaleString('tr-TR')} karakter
              </p>
            </div>
          </div>
        </Modal>
      )}

      {viewDoc && (
        <Modal title={viewDoc.title} onClose={() => setViewDoc(null)} wide>
          <pre className="whitespace-pre-wrap text-sm text-slate-700 font-mono bg-slate-50 p-4 rounded-lg max-h-[60vh] overflow-y-auto">
            {viewDoc.content}
          </pre>
        </Modal>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500 mb-0.5">{label}</div>
      <div className="text-sm font-semibold text-slate-900 truncate">{value}</div>
    </div>
  );
}

function statusLabel(s: string) {
  if (s === 'ready') return 'Hazir';
  if (s === 'training') return 'Egitiliyor';
  return 'Taslak';
}

function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div
        className={`bg-white rounded-2xl shadow-2xl w-full ${
          wide ? 'max-w-4xl' : 'max-w-2xl'
        } max-h-[90vh] overflow-hidden flex flex-col`}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-100 flex-shrink-0">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="flex gap-2 p-5 border-t border-slate-100 flex-shrink-0">{footer}</div>
        )}
      </div>
    </div>
  );
}
