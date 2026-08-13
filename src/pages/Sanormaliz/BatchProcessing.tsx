import { useState, useRef } from 'react';
import { Upload, FileText, Loader2, CheckCircle2, AlertCircle, Download, Trash2, Play, Pause, BarChart3 } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface BatchFile {
  id: string;
  name: string;
  content: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  result?: {
    outputText: string;
    corrections: number;
    qualityScore: number;
  };
  error?: string;
}

export default function BatchProcessing() {
  const [files, setFiles] = useState<BatchFile[]>([]);
  const [processing, setProcessing] = useState(false);
  const [mode, setMode] = useState<'basic' | 'llm' | 'dictionary'>('basic');
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef(false);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const readers = selectedFiles.map(file => {
      return new Promise<BatchFile>((resolve) => {
        const reader = new FileReader();
        reader.onload = (evt) => {
          resolve({
            id: Math.random().toString(36).slice(2),
            name: file.name,
            content: evt.target?.result as string,
            status: 'pending',
          });
        };
        reader.readAsText(file);
      });
    });

    Promise.all(readers).then(newFiles => {
      setFiles(prev => [...prev, ...newFiles]);
    });
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const processAllFiles = async () => {
    const pending = files.filter(f => f.status === 'pending' || f.status === 'error');
    if (pending.length === 0) return;

    setProcessing(true);
    abortRef.current = false;
    setProgress({ current: 0, total: pending.length });

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setProcessing(false);
      return;
    }

    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/normalize-turkish-text`;

    for (let i = 0; i < pending.length; i++) {
      if (abortRef.current) break;

      const file = pending[i];
      setFiles(prev => prev.map(f => f.id === file.id ? { ...f, status: 'processing' } : f));
      setProgress({ current: i + 1, total: pending.length });

      try {
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'normalize',
            text: file.content,
            mode,
            title: file.name.replace(/\.[^.]+$/, ''),
            source: 'batch',
          }),
        });

        const data = await response.json();
        if (data.error) throw new Error(data.error);

        const words = file.content.split(/\s+/).filter(Boolean).length;
        const errorRate = (data.corrections?.length || 0) / Math.max(words, 1);
        const qualityScore = Math.max(0, Math.round(100 - errorRate * 150));

        setFiles(prev => prev.map(f => f.id === file.id ? {
          ...f,
          status: 'completed',
          result: {
            outputText: data.outputText,
            corrections: data.corrections?.length || 0,
            qualityScore,
          },
        } : f));
      } catch (err: any) {
        setFiles(prev => prev.map(f => f.id === file.id ? {
          ...f,
          status: 'error',
          error: err.message,
        } : f));
      }
    }

    setProcessing(false);
  };

  const stopProcessing = () => {
    abortRef.current = true;
  };

  const downloadResults = () => {
    const completed = files.filter(f => f.status === 'completed' && f.result);
    if (completed.length === 0) return;

    const content = completed.map(f => {
      return `=== ${f.name} ===\n${f.result!.outputText}\n`;
    }).join('\n---\n\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `normalize_sonuclari_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const completedCount = files.filter(f => f.status === 'completed').length;
  const errorCount = files.filter(f => f.status === 'error').length;
  const avgScore = files.filter(f => f.result).reduce((s, f) => s + (f.result?.qualityScore || 0), 0) / Math.max(completedCount, 1);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Toplu Dosya Isleme</h1>
        <p className="text-slate-500 text-sm mt-1">Birden fazla dosyayi aynı anda yukleyip normalize edin</p>
      </div>

      {/* Upload Area */}
      <div className="bg-white border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center hover:border-sky-400 transition-colors">
        <div className="w-14 h-14 rounded-2xl bg-sky-50 flex items-center justify-center mx-auto mb-4">
          <Upload className="w-7 h-7 text-sky-500" />
        </div>
        <p className="text-sm font-semibold text-slate-700 mb-1">Dosyalari surukleyin veya secin</p>
        <p className="text-xs text-slate-400 mb-4">TXT, SRT, VTT, CSV desteklenir - birden fazla dosya secebilirsiniz</p>
        <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-medium cursor-pointer transition-colors">
          <Upload className="w-4 h-4" />
          Dosya Sec
          <input ref={fileRef} type="file" multiple accept=".txt,.srt,.vtt,.csv" className="hidden" onChange={handleFileSelect} />
        </label>
      </div>

      {/* Controls */}
      {files.length > 0 && (
        <div className="flex items-center justify-between bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-4">
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as any)}
              disabled={processing}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="basic">Kural Tabanli</option>
              <option value="dictionary">Sozluk</option>
              <option value="llm">AI Destekli</option>
            </select>
            <div className="text-xs text-slate-500">
              {files.length} dosya | {completedCount} tamamlandi | {errorCount} hata
            </div>
          </div>
          <div className="flex items-center gap-2">
            {completedCount > 0 && (
              <button
                onClick={downloadResults}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-sm font-medium transition-colors border border-emerald-200"
              >
                <Download className="w-4 h-4" />
                Sonuclari Indir
              </button>
            )}
            {processing ? (
              <button
                onClick={stopProcessing}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl text-sm font-medium transition-colors border border-red-200"
              >
                <Pause className="w-4 h-4" />
                Durdur
              </button>
            ) : (
              <button
                onClick={processAllFiles}
                disabled={files.filter(f => f.status === 'pending' || f.status === 'error').length === 0}
                className="flex items-center gap-1.5 px-5 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4" />
                Tumu Isle
              </button>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {processing && (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-sky-700">Isleniyor...</span>
            <span className="text-xs text-sky-600">{progress.current}/{progress.total}</span>
          </div>
          <div className="w-full bg-sky-100 rounded-full h-2">
            <div
              className="bg-sky-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Stats */}
      {completedCount > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center">
            <BarChart3 className="w-5 h-5 text-sky-500 mx-auto mb-2" />
            <p className="text-2xl font-bold text-slate-800">{completedCount}</p>
            <p className="text-xs text-slate-500">Tamamlanan</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-2" />
            <p className="text-2xl font-bold text-slate-800">{Math.round(avgScore)}</p>
            <p className="text-xs text-slate-500">Ort. Kalite Skoru</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center">
            <FileText className="w-5 h-5 text-amber-500 mx-auto mb-2" />
            <p className="text-2xl font-bold text-slate-800">
              {files.filter(f => f.result).reduce((s, f) => s + (f.result?.corrections || 0), 0)}
            </p>
            <p className="text-xs text-slate-500">Toplam Duzeltme</p>
          </div>
        </div>
      )}

      {/* File List */}
      {files.length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
          <div className="divide-y divide-slate-100">
            {files.map((file) => (
              <div key={file.id} className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50/50 transition-colors">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  file.status === 'completed' ? 'bg-emerald-50' :
                  file.status === 'processing' ? 'bg-sky-50' :
                  file.status === 'error' ? 'bg-red-50' : 'bg-slate-50'
                }`}>
                  {file.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                  {file.status === 'processing' && <Loader2 className="w-4 h-4 text-sky-500 animate-spin" />}
                  {file.status === 'error' && <AlertCircle className="w-4 h-4 text-red-500" />}
                  {file.status === 'pending' && <FileText className="w-4 h-4 text-slate-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                  <p className="text-xs text-slate-400">
                    {file.content.length} karakter
                    {file.result && ` | ${file.result.corrections} duzeltme | Skor: ${file.result.qualityScore}/100`}
                    {file.error && <span className="text-red-500"> | {file.error}</span>}
                  </p>
                </div>
                {file.result && (
                  <div className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    file.result.qualityScore >= 80 ? 'bg-emerald-50 text-emerald-700' :
                    file.result.qualityScore >= 60 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
                  }`}>
                    {file.result.qualityScore}
                  </div>
                )}
                <button
                  onClick={() => removeFile(file.id)}
                  disabled={file.status === 'processing'}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
