import { useState, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { Upload, Webhook, FileText, RefreshCw, CheckCircle2, Clock, Database, XCircle, X, Loader2, AlertTriangle } from 'lucide-react';
import { mockImportSources, mockImportLogs } from './mockData';
import type { ImportLog } from './types';

const sourceStatusColors: Record<string, { bg: string; text: string; dot: string }> = {
  active: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  pending: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  error: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  not_configured: { bg: 'bg-slate-50', text: 'text-slate-500', dot: 'bg-slate-400' },
};

export default function DataImport() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [importing, setImporting] = useState<string | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showWebhookModal, setShowWebhookModal] = useState(false);
  const [showValidateModal, setShowValidateModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadSource, setUploadSource] = useState('quality');
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);
  const [webhookTriggering, setWebhookTriggering] = useState(false);
  const [webhookDone, setWebhookDone] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validateDone, setValidateDone] = useState(false);
  const [logs, setLogs] = useState<ImportLog[]>(mockImportLogs);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImport = (sourceId: string) => {
    setImporting(sourceId);
    setTimeout(() => setImporting(null), 2000);
  };

  const handleUpload = () => {
    setUploading(true);
    setTimeout(() => {
      setUploading(false);
      setUploadDone(true);
      if (uploadFile) {
        const newLog: ImportLog = {
          id: `IL${logs.length + 1}`,
          fileName: uploadFile.name,
          source: uploadSource,
          uploadDate: new Date().toISOString().replace('T', ' ').slice(0, 16),
          records: Math.floor(Math.random() * 10) + 3,
          status: 'success',
          errors: 0,
        };
        setLogs([newLog, ...logs]);
      }
    }, 2000);
  };

  const handleTriggerWebhook = () => {
    setWebhookTriggering(true);
    setTimeout(() => {
      setWebhookTriggering(false);
      setWebhookDone(true);
    }, 2500);
  };

  const handleValidate = () => {
    setValidating(true);
    setTimeout(() => {
      setValidating(false);
      setValidateDone(true);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Data Import</p>
        <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Veri Yukleme Merkezi' : 'Data Import Center'}</h1>
        <p className="text-sm text-slate-500 mt-1">{tr ? 'Performans verilerinizi farkli kaynaklardan yukleyin' : 'Import performance data from various sources'}</p>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button onClick={() => { setShowUploadModal(true); setUploadDone(false); setUploadFile(null); }} className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all group">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center">
            <Upload className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 group-hover:text-blue-700 transition-colors">Upload Excel</p>
            <p className="text-xs text-slate-400">{tr ? 'Tekil dosya yukle' : 'Single file upload'}</p>
          </div>
        </button>
        <button onClick={() => { setShowWebhookModal(true); setWebhookDone(false); }} className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all group">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-600 to-emerald-800 flex items-center justify-center">
            <Webhook className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 group-hover:text-emerald-700 transition-colors">Trigger n8n</p>
            <p className="text-xs text-slate-400">{tr ? 'Webhook tetikle' : 'Trigger workflow'}</p>
          </div>
        </button>
        <button onClick={() => { setShowValidateModal(true); setValidateDone(false); }} className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all group">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center">
            <RefreshCw className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 group-hover:text-amber-700 transition-colors">{tr ? 'Dogrula' : 'Validate'}</p>
            <p className="text-xs text-slate-400">{tr ? 'Yuklenen veriyi dogrula' : 'Validate imported data'}</p>
          </div>
        </button>
        <button className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all group">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 group-hover:text-slate-700 transition-colors">{tr ? 'Loglar' : 'View Logs'}</p>
            <p className="text-xs text-slate-400">{tr ? 'Import gecmisi' : 'Import history'}</p>
          </div>
        </button>
      </div>

      {/* Data Sources Grid */}
      <div>
        <h2 className="text-sm font-bold text-slate-800 mb-4">{tr ? 'Veri Kaynaklari' : 'Data Sources'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mockImportSources.map(source => {
            const sc = sourceStatusColors[source.status];
            return (
              <div key={source.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-slate-400" />
                    <h3 className="text-sm font-semibold text-slate-800">{source.name}</h3>
                  </div>
                  <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${sc.bg} ${sc.text}`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                    {source.status}
                  </div>
                </div>
                <div className="space-y-2 mb-4">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">{tr ? 'Son Guncelleme' : 'Last Update'}</span>
                    <span className="text-slate-700 font-medium">{source.lastUpdate}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">{tr ? 'Kayit Sayisi' : 'Records'}</span>
                    <span className="text-slate-700 font-medium">{source.recordCount}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">{tr ? 'Hata' : 'Errors'}</span>
                    <span className={`font-medium ${source.errorCount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{source.errorCount}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleImport(source.id)}
                  disabled={importing === source.id}
                  className="w-full py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors disabled:opacity-50"
                >
                  {importing === source.id ? (
                    <span className="flex items-center justify-center gap-1.5"><RefreshCw className="w-3 h-3 animate-spin" />{tr ? 'Yukleniyor...' : 'Importing...'}</span>
                  ) : (
                    tr ? 'Veri Yukle' : 'Import Data'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Import History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800">{tr ? 'Son Yuklenen Dosyalar' : 'Last Imported Files'}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Dosya Adi' : 'File Name'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Kaynak' : 'Source'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Tarih' : 'Date'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Kayit' : 'Records'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Durum' : 'Status'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Hata' : 'Errors'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-800 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-slate-400" />
                    {log.fileName}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{log.source}</td>
                  <td className="px-4 py-3 text-slate-500">{log.uploadDate}</td>
                  <td className="px-4 py-3 text-center text-slate-700 font-medium">{log.records}</td>
                  <td className="px-4 py-3 text-center">
                    {log.status === 'success' && <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-semibold"><CheckCircle2 className="w-3.5 h-3.5" />Success</span>}
                    {log.status === 'partial' && <span className="inline-flex items-center gap-1 text-amber-600 text-xs font-semibold"><Clock className="w-3.5 h-3.5" />Partial</span>}
                    {log.status === 'failed' && <span className="inline-flex items-center gap-1 text-red-600 text-xs font-semibold"><XCircle className="w-3.5 h-3.5" />Failed</span>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`font-medium ${log.errors > 0 ? 'text-red-600' : 'text-slate-400'}`}>{log.errors}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Excel Dosyasi Yukle' : 'Upload Excel File'}</h3>
              <button onClick={() => setShowUploadModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              {!uploading && !uploadDone && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Veri Kaynagi' : 'Data Source'}</label>
                    <select value={uploadSource} onChange={e => setUploadSource(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
                      <option value="quality">Quality Data</option>
                      <option value="break_shift">Break & Shift Adherence</option>
                      <option value="tbo_sl">TBO & SL Data</option>
                      <option value="attendance">Attendance / Leave</option>
                      <option value="sales">Sales Performance</option>
                      <option value="penalty">Complaint / Penalty</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Dosya' : 'File'}</label>
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center cursor-pointer hover:border-blue-300 hover:bg-blue-50/50 transition-colors"
                    >
                      {uploadFile ? (
                        <div className="flex items-center justify-center gap-2">
                          <FileText className="w-5 h-5 text-blue-600" />
                          <span className="text-sm font-medium text-slate-800">{uploadFile.name}</span>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                          <p className="text-sm text-slate-500">{tr ? 'Dosya secmek icin tiklayin' : 'Click to select a file'}</p>
                          <p className="text-xs text-slate-400 mt-1">.xlsx, .xls, .csv</p>
                        </>
                      )}
                    </div>
                    <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e => setUploadFile(e.target.files?.[0] || null)} />
                  </div>
                </>
              )}
              {uploading && (
                <div className="flex flex-col items-center py-8">
                  <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
                  <p className="text-sm font-medium text-slate-700">{tr ? 'Dosya yukleniyor ve isleniyor...' : 'Uploading and processing file...'}</p>
                </div>
              )}
              {uploadDone && (
                <div className="flex flex-col items-center py-8">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">{tr ? 'Yukleme Basarili' : 'Upload Successful'}</h4>
                  <p className="text-sm text-slate-500 mt-1">{tr ? 'Dosya basariyla yuklendi ve islendi.' : 'File uploaded and processed successfully.'}</p>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowUploadModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">
                {uploadDone ? (tr ? 'Kapat' : 'Close') : (tr ? 'Iptal' : 'Cancel')}
              </button>
              {!uploading && !uploadDone && (
                <button onClick={handleUpload} disabled={!uploadFile} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors disabled:opacity-40">
                  <Upload className="w-4 h-4" />{tr ? 'Yukle' : 'Upload'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Webhook Modal */}
      {showWebhookModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'n8n Webhook Tetikle' : 'Trigger n8n Webhook'}</h3>
              <button onClick={() => setShowWebhookModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              {!webhookTriggering && !webhookDone && (
                <>
                  <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                    <h4 className="text-xs font-bold text-slate-700">{tr ? 'Webhook Bilgisi' : 'Webhook Info'}</h4>
                    <div className="text-xs space-y-1.5">
                      <div className="flex justify-between"><span className="text-slate-500">URL</span><span className="font-mono text-slate-700">https://n8n.example.com/webhook/perf-data</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Method</span><span className="font-medium text-slate-700">POST</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">{tr ? 'Son Basarili' : 'Last Success'}</span><span className="text-slate-700">2026-05-17 09:00</span></div>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Veri Tipi' : 'Data Type'}</label>
                    <select className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm">
                      <option>{tr ? 'Tum Veriler' : 'All Data'}</option>
                      <option>Quality Data</option>
                      <option>Attendance Data</option>
                      <option>TBO & SL Data</option>
                    </select>
                  </div>
                </>
              )}
              {webhookTriggering && (
                <div className="flex flex-col items-center py-8">
                  <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mb-4" />
                  <p className="text-sm font-medium text-slate-700">{tr ? 'n8n workflow tetikleniyor...' : 'Triggering n8n workflow...'}</p>
                  <p className="text-xs text-slate-400 mt-1">{tr ? 'Veri cekiliyor' : 'Fetching data'}</p>
                </div>
              )}
              {webhookDone && (
                <div className="flex flex-col items-center py-8">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">{tr ? 'Webhook Tetiklendi' : 'Webhook Triggered'}</h4>
                  <p className="text-sm text-slate-500 mt-1">{tr ? 'n8n workflow basariyla calisti. Veriler yukleniyor.' : 'n8n workflow executed. Data is being imported.'}</p>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowWebhookModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">
                {webhookDone ? (tr ? 'Kapat' : 'Close') : (tr ? 'Iptal' : 'Cancel')}
              </button>
              {!webhookTriggering && !webhookDone && (
                <button onClick={handleTriggerWebhook} className="px-5 py-2.5 text-sm font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-2 transition-colors">
                  <Webhook className="w-4 h-4" />{tr ? 'Tetikle' : 'Trigger'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Validate Modal */}
      {showValidateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Veri Dogrulama' : 'Validate Data'}</h3>
              <button onClick={() => setShowValidateModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6">
              {!validating && !validateDone && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600">{tr ? 'Yuklenen tum verileri dogrulama islemine baslamak istiyor musunuz?' : 'Do you want to start validation on all imported data?'}</p>
                  <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-600 space-y-1">
                    <p>{tr ? 'Kontrol edilecekler:' : 'Will check for:'}</p>
                    <ul className="list-disc list-inside space-y-0.5 text-slate-500">
                      <li>{tr ? 'Eksik KPI verileri' : 'Missing KPI data'}</li>
                      <li>{tr ? 'Tekrar kayitlar' : 'Duplicate records'}</li>
                      <li>{tr ? 'Skala disi degerler' : 'Out-of-range values'}</li>
                      <li>{tr ? 'Format hatalari' : 'Format errors'}</li>
                    </ul>
                  </div>
                </div>
              )}
              {validating && (
                <div className="flex flex-col items-center py-8">
                  <Loader2 className="w-10 h-10 text-amber-600 animate-spin mb-4" />
                  <p className="text-sm font-medium text-slate-700">{tr ? 'Veriler dogrulaniyor...' : 'Validating data...'}</p>
                </div>
              )}
              {validateDone && (
                <div className="flex flex-col items-center py-6 space-y-4">
                  <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center">
                    <AlertTriangle className="w-7 h-7 text-amber-600" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">{tr ? 'Dogrulama Tamamlandi' : 'Validation Complete'}</h4>
                  <div className="bg-slate-50 rounded-xl p-4 w-full grid grid-cols-3 gap-3 text-center">
                    <div><p className="text-lg font-bold text-emerald-600">3</p><p className="text-[10px] text-slate-500">{tr ? 'Hazir' : 'Ready'}</p></div>
                    <div><p className="text-lg font-bold text-amber-600">5</p><p className="text-[10px] text-slate-500">{tr ? 'Sorun' : 'Issues'}</p></div>
                    <div><p className="text-lg font-bold text-red-600">2</p><p className="text-[10px] text-slate-500">{tr ? 'Kritik' : 'Critical'}</p></div>
                  </div>
                  <p className="text-xs text-slate-500 text-center">{tr ? 'Detaylar icin Dogrulama sayfasini ziyaret edin.' : 'Visit the Validation page for details.'}</p>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowValidateModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">
                {validateDone ? (tr ? 'Kapat' : 'Close') : (tr ? 'Iptal' : 'Cancel')}
              </button>
              {!validating && !validateDone && (
                <button onClick={handleValidate} className="px-5 py-2.5 text-sm font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700 flex items-center gap-2 transition-colors">
                  <RefreshCw className="w-4 h-4" />{tr ? 'Dogrulamayi Baslat' : 'Start Validation'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
