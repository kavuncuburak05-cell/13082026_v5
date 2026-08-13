import { useState, useRef, useEffect } from 'react';
import {
  Mail, Upload, FileSpreadsheet, CheckCircle, AlertCircle, Send, Loader2, X,
  Clock, Users, Settings, Save, Link2, Eye, EyeOff, ArrowRight, Shield, FileText
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import * as XLSX from 'xlsx';

interface UploadState {
  status: 'idle' | 'uploading' | 'success' | 'error';
  message?: string;
  fileName?: string;
  fileSize?: string;
}

export default function EmailSend() {
  const { language } = useLanguage();
  const { userProfile } = useAuth();
  const [uploadState, setUploadState] = useState<UploadState>({ status: 'idle' });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [history, setHistory] = useState<Array<{ fileName: string; date: string; status: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookInput, setWebhookInput] = useState('');
  const [loadingWebhook, setLoadingWebhook] = useState(true);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [webhookSaveStatus, setWebhookSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [showWebhookUrl, setShowWebhookUrl] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const isSuperAdmin = userProfile?.role === 'superadmin';
  const isAdmin = userProfile?.role === 'admin' || isSuperAdmin;
  const tr = language === 'tr';

  useEffect(() => {
    loadWebhookUrl();
  }, [userProfile?.tenant_id]);

  const loadWebhookUrl = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoadingWebhook(true);
      const { data, error } = await supabase
        .from('tenants')
        .select('mail_automation_webhook_url')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      const url = data?.mail_automation_webhook_url || '';
      setWebhookUrl(url);
      setWebhookInput(url);
    } catch {
      setWebhookUrl('');
      setWebhookInput('');
    } finally {
      setLoadingWebhook(false);
    }
  };

  const handleSaveWebhook = async () => {
    if (!userProfile?.tenant_id) return;
    setSavingWebhook(true);
    setWebhookSaveStatus('idle');
    try {
      const { error } = await supabase
        .from('tenants')
        .update({ mail_automation_webhook_url: webhookInput.trim() })
        .eq('id', userProfile.tenant_id);

      if (error) throw error;
      setWebhookUrl(webhookInput.trim());
      setWebhookSaveStatus('success');
      setTimeout(() => setWebhookSaveStatus('idle'), 3000);
    } catch {
      setWebhookSaveStatus('error');
      setTimeout(() => setWebhookSaveStatus('idle'), 3000);
    } finally {
      setSavingWebhook(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const isValidFile = (file: File): boolean => {
    const validExtensions = ['.xlsx', '.xls', '.csv', '.pdf', '.doc', '.docx', '.txt', '.json'];
    return validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
  };

  const handleFileSelect = (file: File) => {
    if (!isValidFile(file)) {
      setUploadState({
        status: 'error',
        message: tr
          ? 'Desteklenen formatlar: Excel, CSV, PDF, Word, TXT, JSON'
          : 'Supported formats: Excel, CSV, PDF, Word, TXT, JSON',
      });
      return;
    }
    setSelectedFile(file);
    setUploadState({ status: 'idle', fileName: file.name, fileSize: formatFileSize(file.size) });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  };

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragOver(true); };
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragOver(false); };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelect(file);
  };

  const parseFileContent = async (file: File): Promise<{ rows: Record<string, any>[]; headers: string[]; sheetName: string }> => {
    const ext = file.name.toLowerCase().split('.').pop() || '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      return { rows: [], headers: [], sheetName: '' };
    }
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames[0] || '';
      const ws = wb.Sheets[sheetName];
      if (!ws) return { rows: [], headers: [], sheetName };
      const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
      const headers = jsonData.length > 0 ? Object.keys(jsonData[0]) : [];
      return { rows: jsonData, headers, sheetName };
    } catch {
      return { rows: [], headers: [], sheetName: '' };
    }
  };

  const handleSendToWebhook = async () => {
    if (!selectedFile) return;

    if (!webhookUrl) {
      setUploadState({
        status: 'error',
        message: tr
          ? 'Webhook URL ayarlanmamis. Lutfen yoneticiye basvurun.'
          : 'Webhook URL is not configured. Please contact your administrator.',
      });
      return;
    }

    setUploadState(prev => ({ ...prev, status: 'uploading' }));

    try {
      const parsedContent = await parseFileContent(selectedFile);

      // Convert file to base64
      const arrayBuffer = await selectedFile.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const fileBase64 = btoa(binary);

      const fileContentPayload = parsedContent.rows.length > 0
        ? { _headers: parsedContent.headers, _sheet_name: parsedContent.sheetName, rows: parsedContent.rows }
        : null;

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/email-send-proxy`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_name: selectedFile.name,
          file_size: selectedFile.size,
          file_type: selectedFile.name.split('.').pop() || '',
          file_content_base64: fileBase64,
          parsed_data: fileContentPayload,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);

      setUploadState({
        status: 'success',
        message: tr
          ? 'Dosya basariyla gonderildi! E-posta gonderim sureci baslatildi.'
          : 'File sent successfully! Email send process started.',
        fileName: selectedFile.name,
      });

      setHistory(prev => [{
        fileName: selectedFile.name,
        date: new Date().toLocaleString(tr ? 'tr-TR' : 'en-US'),
        status: 'success',
      }, ...prev]);

      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error: any) {
      setUploadState({
        status: 'error',
        message: tr
          ? `Gonderim sirasinda bir hata olustu: ${error.message}`
          : `An error occurred during upload: ${error.message}`,
        fileName: selectedFile?.name,
      });
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setUploadState({ status: 'idle' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div>
      <div className="space-y-6 max-w-[100vw]">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-cyan-600 bg-clip-text text-transparent">
                {tr ? 'Email Gonder' : 'Send Email'}
              </h1>
              <p className="text-slate-600 mt-1 text-sm">
                {tr
                  ? 'Dosyanizi yukleyerek otomatik e-posta gonderim surecini baslatin'
                  : 'Start the automated email send process by uploading your file'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {isSuperAdmin && (
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    showSettings
                      ? 'bg-slate-900 text-white shadow-lg'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  {tr ? 'Ayarlar' : 'Settings'}
                </button>
              )}
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-lg">
                <Mail className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Webhook Settings - SuperAdmin only */}
        {isSuperAdmin && showSettings && (
          <div className="bg-white rounded-xl shadow-lg border-2 border-slate-900 overflow-hidden">
            <div className="bg-slate-900 p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center backdrop-blur-sm">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    {tr ? 'Webhook Ayarlari' : 'Webhook Settings'}
                    <span className="text-[10px] uppercase tracking-wider bg-teal-500 text-white px-2 py-0.5 rounded-full font-bold">
                      SuperAdmin
                    </span>
                  </h2>
                  <p className="text-sm text-slate-400">
                    {tr
                      ? 'E-posta gonderimi icin tetiklenecek webhook URL\'ini yapilandirin'
                      : 'Configure the webhook URL to be triggered for email sending'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Webhook URL
                  </label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2">
                      <Link2 className="w-4 h-4 text-slate-400" />
                    </div>
                    <input
                      type={showWebhookUrl ? 'text' : 'password'}
                      value={webhookInput}
                      onChange={(e) => setWebhookInput(e.target.value)}
                      placeholder="https://your-webhook-url.com/webhook/..."
                      className="w-full pl-10 pr-12 py-3 border-2 border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all"
                    />
                    <button
                      onClick={() => setShowWebhookUrl(!showWebhookUrl)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showWebhookUrl ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    {tr
                      ? 'Dosya yuklendiginde bu URL tetiklenecektir. FormData olarak dosya ve kullanici bilgileri gonderilir.'
                      : 'This URL will be triggered when a file is uploaded. File and user info are sent as FormData.'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleSaveWebhook}
                    disabled={savingWebhook || webhookInput === webhookUrl}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      savingWebhook || webhookInput === webhookUrl
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-teal-600 text-white hover:bg-teal-700 shadow-lg hover:shadow-xl'
                    }`}
                  >
                    {savingWebhook ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {tr ? 'Kaydet' : 'Save'}
                  </button>

                  {webhookSaveStatus === 'success' && (
                    <span className="flex items-center gap-1 text-sm text-emerald-600 font-medium">
                      <CheckCircle className="w-4 h-4" />
                      {tr ? 'Kaydedildi' : 'Saved'}
                    </span>
                  )}
                  {webhookSaveStatus === 'error' && (
                    <span className="flex items-center gap-1 text-sm text-red-600 font-medium">
                      <AlertCircle className="w-4 h-4" />
                      {tr ? 'Hata olustu' : 'Error occurred'}
                    </span>
                  )}
                </div>

                {webhookUrl && (
                  <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <p className="text-xs text-emerald-700 font-medium">
                      {tr ? 'Webhook URL aktif ve yapilandirilmis' : 'Webhook URL is active and configured'}
                    </p>
                  </div>
                )}

                {!webhookUrl && !loadingWebhook && (
                  <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <p className="text-xs text-amber-700 font-medium">
                      {tr ? 'Webhook URL henuz ayarlanmamis' : 'Webhook URL is not yet configured'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Feature cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-teal-500 to-teal-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-teal-100 text-xs font-medium mb-1">
                  {tr ? 'Dosya Destegi' : 'File Support'}
                </p>
                <p className="text-xl font-bold">Excel, CSV, PDF</p>
              </div>
              <div className="bg-white/20 rounded-lg p-2">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-cyan-100 text-xs font-medium mb-1">
                  {tr ? 'Webhook Tetikleme' : 'Webhook Trigger'}
                </p>
                <p className="text-xl font-bold">
                  {tr ? 'Otomasyon' : 'Automation'}
                </p>
              </div>
              <div className="bg-white/20 rounded-lg p-2">
                <Send className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-100 text-xs font-medium mb-1">
                  {tr ? 'Toplu E-Posta' : 'Bulk Email'}
                </p>
                <p className="text-xl font-bold">
                  {tr ? 'Hizli & Guvenli' : 'Fast & Secure'}
                </p>
              </div>
              <div className="bg-white/20 rounded-lg p-2">
                <Users className="w-6 h-6" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-r from-teal-600 to-cyan-600 p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-sm">
                    <Upload className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {tr ? 'Dosya Yukle' : 'Upload File'}
                    </h2>
                    <p className="text-sm text-teal-50">
                      {tr
                        ? 'E-posta gonderim verilerinizi iceren dosyanizi yukleyin'
                        : 'Upload your file containing email send data'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                {!webhookUrl && !loadingWebhook && (
                  <div className="mb-4 flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-amber-800">
                        {tr
                          ? 'Webhook URL henuz ayarlanmamis. Dosya gonderilemez.'
                          : 'Webhook URL is not configured yet. Files cannot be sent.'}
                      </p>
                      {isSuperAdmin && (
                        <button
                          onClick={() => setShowSettings(true)}
                          className="mt-1 text-xs text-amber-700 underline hover:text-amber-900 transition-colors"
                        >
                          {tr ? 'Ayarlardan yapilandirin' : 'Configure in settings'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`
                    relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer
                    transition-all duration-300
                    ${isDragOver
                      ? 'border-teal-500 bg-teal-50 scale-[1.02]'
                      : selectedFile
                        ? 'border-teal-400 bg-gradient-to-br from-teal-50 to-cyan-50'
                        : 'border-slate-300 hover:border-teal-400 hover:bg-slate-50'
                    }
                  `}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.txt,.json"
                    onChange={handleInputChange}
                  />

                  {selectedFile ? (
                    <div className="space-y-3">
                      <div className="w-16 h-16 mx-auto bg-gradient-to-br from-teal-500 to-cyan-500 rounded-2xl flex items-center justify-center shadow-lg">
                        <FileText className="w-8 h-8 text-white" />
                      </div>
                      <div>
                        <p className="text-base font-bold text-slate-900">{selectedFile.name}</p>
                        <p className="text-sm text-slate-500">{formatFileSize(selectedFile.size)}</p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleReset(); }}
                        className="inline-flex items-center gap-1 text-sm text-red-500 hover:text-red-700 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        {tr ? 'Dosyayi Kaldir' : 'Remove File'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="w-16 h-16 mx-auto bg-gradient-to-br from-slate-200 to-slate-300 rounded-2xl flex items-center justify-center transition-all">
                        <Upload className="w-8 h-8 text-slate-500" />
                      </div>
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {tr
                            ? 'Dosya yuklemek icin tiklayin veya surukleyin'
                            : 'Click or drag file to upload'}
                        </p>
                        <p className="text-sm text-slate-500 mt-1">
                          {tr
                            ? 'Desteklenen formatlar: .xlsx, .xls, .csv, .pdf, .doc, .docx, .txt, .json'
                            : 'Supported formats: .xlsx, .xls, .csv, .pdf, .doc, .docx, .txt, .json'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {uploadState.status === 'success' && (
                  <div className="mt-4 flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm font-semibold text-emerald-800">{uploadState.message}</p>
                  </div>
                )}

                {uploadState.status === 'error' && (
                  <div className="mt-4 flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm font-semibold text-red-800">{uploadState.message}</p>
                  </div>
                )}

                <button
                  onClick={handleSendToWebhook}
                  disabled={!selectedFile || uploadState.status === 'uploading' || !webhookUrl}
                  className={`
                    mt-6 w-full py-4 px-6 rounded-xl font-bold text-base text-white
                    transition-all duration-300 flex items-center justify-center gap-3 shadow-lg
                    ${!selectedFile || uploadState.status === 'uploading' || !webhookUrl
                      ? 'bg-slate-300 cursor-not-allowed'
                      : 'bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 hover:shadow-xl hover:scale-[1.01]'
                    }
                  `}
                >
                  {uploadState.status === 'uploading' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {tr ? 'Gonderiliyor...' : 'Sending...'}
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      {tr ? 'E-Posta Surecini Baslat' : 'Start Email Send Process'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-teal-600" />
                {tr ? 'Nasil Calisir?' : 'How It Works?'}
              </h3>
              <div className="space-y-4">
                {[
                  {
                    step: '1',
                    title: tr ? 'Dosyanizi Hazirlayin' : 'Prepare Your File',
                    desc: tr
                      ? 'E-posta alicilari ve iceriklerini iceren dosyanizi hazirlayin.'
                      : 'Prepare your file containing email recipients and content.',
                    color: 'from-teal-500 to-teal-600',
                  },
                  {
                    step: '2',
                    title: tr ? 'Yukleyin' : 'Upload',
                    desc: tr
                      ? 'Dosyanizi surukle-birak veya tiklayarak yukleyin.'
                      : 'Upload your file by drag-and-drop or click.',
                    color: 'from-cyan-500 to-cyan-600',
                  },
                  {
                    step: '3',
                    title: tr ? 'Sureci Baslatin' : 'Start Process',
                    desc: tr
                      ? 'Buton ile gonderin, e-posta otomasyon sureci otomatik baslasin.'
                      : 'Click send, email automation starts automatically.',
                    color: 'from-emerald-500 to-emerald-600',
                  },
                ].map((item) => (
                  <div key={item.step} className="flex items-start gap-3">
                    <div className={`w-8 h-8 bg-gradient-to-br ${item.color} rounded-lg flex items-center justify-center text-white text-sm font-bold flex-shrink-0 shadow-md`}>
                      {item.step}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                <FileText className="w-5 h-5 text-teal-600" />
                {tr ? 'Webhook Bilgileri' : 'Webhook Info'}
              </h3>
              <div className="space-y-2 text-xs text-slate-600">
                <p className="font-medium text-slate-800">{tr ? 'Gonderilen veriler:' : 'Data sent:'}</p>
                <div className="bg-slate-50 rounded-lg p-3 font-mono space-y-1">
                  <p><span className="text-teal-600">file</span>: {tr ? 'Yuklenen dosya' : 'Uploaded file'}</p>
                  <p><span className="text-teal-600">tenant_id</span>: {tr ? 'Kurum ID' : 'Tenant ID'}</p>
                  <p><span className="text-teal-600">user_id</span>: {tr ? 'Kullanici ID' : 'User ID'}</p>
                  <p><span className="text-teal-600">user_email</span>: {tr ? 'Kullanici e-postasi' : 'User email'}</p>
                  <p><span className="text-teal-600">user_name</span>: {tr ? 'Kullanici adi' : 'User name'}</p>
                  <p><span className="text-teal-600">action</span>: email_send</p>
                  <p><span className="text-teal-600">timestamp</span>: ISO 8601</p>
                </div>
              </div>
            </div>

            {history.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <ArrowRight className="w-5 h-5 text-teal-600" />
                  {tr ? 'Son Gonderimler' : 'Recent Submissions'}
                </h3>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {history.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{item.fileName}</p>
                        <p className="text-xs text-slate-500">{item.date}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
