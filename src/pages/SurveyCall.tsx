import { useState, useRef, useEffect } from 'react';
import { PhoneCall, Upload, FileSpreadsheet, CheckCircle, AlertCircle, Send, Loader2, X, Clock, Users, Settings, Save, Link2, Eye, EyeOff, ArrowRight, Shield } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

const DEFAULT_WEBHOOK_URL = 'https://primary-production-4731.up.railway.app/webhook-test/8578cad2-f69a-4fbc-bca1-c66087ff324d';

interface UploadState {
  status: 'idle' | 'uploading' | 'success' | 'error';
  message?: string;
  fileName?: string;
  fileSize?: string;
}

export function SurveyCall() {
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
        .select('survey_webhook_url')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      const url = data?.survey_webhook_url || DEFAULT_WEBHOOK_URL;
      setWebhookUrl(url);
      setWebhookInput(url);
    } catch (err) {
      console.error('Error loading webhook URL:', err);
      setWebhookUrl(DEFAULT_WEBHOOK_URL);
      setWebhookInput(DEFAULT_WEBHOOK_URL);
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
        .update({ survey_webhook_url: webhookInput.trim() })
        .eq('id', userProfile.tenant_id);

      if (error) throw error;
      setWebhookUrl(webhookInput.trim());
      setWebhookSaveStatus('success');
      setTimeout(() => setWebhookSaveStatus('idle'), 3000);
    } catch (err) {
      console.error('Error saving webhook URL:', err);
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
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
    ];
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    return validTypes.includes(file.type) || validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
  };

  const handleFileSelect = (file: File) => {
    if (!isValidFile(file)) {
      setUploadState({
        status: 'error',
        message: tr
          ? 'L\u00fctfen ge\u00e7erli bir Excel veya CSV dosyas\u0131 y\u00fckleyin (.xlsx, .xls, .csv)'
          : 'Please upload a valid Excel or CSV file (.xlsx, .xls, .csv)',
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

  const handleSendToWebhook = async () => {
    if (!selectedFile) return;

    if (!webhookUrl) {
      setUploadState({
        status: 'error',
        message: tr
          ? 'Webhook URL ayarlanmam\u0131\u015f. L\u00fctfen y\u00f6neticiye ba\u015fvurun.'
          : 'Webhook URL is not configured. Please contact your administrator.',
      });
      return;
    }

    setUploadState(prev => ({ ...prev, status: 'uploading' }));

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('tenant_id', userProfile?.tenant_id || '');
      formData.append('user_id', userProfile?.id || '');
      formData.append('user_email', userProfile?.email || '');
      formData.append('user_name', userProfile?.full_name || '');
      formData.append('timestamp', new Date().toISOString());

      const response = await fetch(webhookUrl, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      setUploadState({
        status: 'success',
        message: tr
          ? 'Dosya ba\u015far\u0131yla g\u00f6nderildi! Anket arama s\u00fcreci ba\u015flat\u0131ld\u0131.'
          : 'File sent successfully! Survey call process started.',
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
          ? `G\u00f6nderim s\u0131ras\u0131nda bir hata olu\u015ftu: ${error.message}`
          : `An error occurred during upload: ${error.message}`,
        fileName: selectedFile.name,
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
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">
                {tr ? 'Anket Arama' : 'Survey Call'}
              </h1>
              <p className="text-slate-600 mt-1 text-sm">
                {tr
                  ? 'Excel dosyan\u0131z\u0131 y\u00fckleyerek otomatik anket arama s\u00fcrecini ba\u015flat\u0131n'
                  : 'Start the automated survey call process by uploading your Excel file'}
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
              <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg">
                <PhoneCall className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        </div>

        {isSuperAdmin && showSettings && (
          <div className="bg-white rounded-xl shadow-lg border-2 border-slate-900 overflow-hidden">
            <div className="bg-slate-900 p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center backdrop-blur-sm">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    {tr ? 'Webhook Ayarlar\u0131' : 'Webhook Settings'}
                    <span className="text-[10px] uppercase tracking-wider bg-amber-500 text-slate-900 px-2 py-0.5 rounded-full font-bold">
                      SuperAdmin
                    </span>
                  </h2>
                  <p className="text-sm text-slate-400">
                    {tr
                      ? 'Anket arama i\u00e7in tetiklenecek webhook URL\'ini yap\u0131land\u0131r\u0131n'
                      : 'Configure the webhook URL to be triggered for survey calls'}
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
                      className="w-full pl-10 pr-12 py-3 border-2 border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all"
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
                      ? 'Excel dosyas\u0131 y\u00fcklenildi\u011finde bu URL tetiklenecektir. FormData olarak dosya ve kullan\u0131c\u0131 bilgileri g\u00f6nderilir.'
                      : 'This URL will be triggered when an Excel file is uploaded. File and user info are sent as FormData.'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleSaveWebhook}
                    disabled={savingWebhook || webhookInput === webhookUrl}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      savingWebhook || webhookInput === webhookUrl
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-orange-600 text-white hover:bg-orange-700 shadow-lg hover:shadow-xl'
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
                    <span className="flex items-center gap-1 text-sm text-emerald-600 font-medium animate-fadeIn">
                      <CheckCircle className="w-4 h-4" />
                      {tr ? 'Kaydedildi' : 'Saved'}
                    </span>
                  )}
                  {webhookSaveStatus === 'error' && (
                    <span className="flex items-center gap-1 text-sm text-red-600 font-medium animate-fadeIn">
                      <AlertCircle className="w-4 h-4" />
                      {tr ? 'Hata olu\u015ftu' : 'Error occurred'}
                    </span>
                  )}
                </div>

                {webhookUrl && (
                  <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <p className="text-xs text-emerald-700 font-medium">
                      {tr ? 'Webhook URL aktif ve yap\u0131land\u0131r\u0131lm\u0131\u015f' : 'Webhook URL is active and configured'}
                    </p>
                  </div>
                )}

                {!webhookUrl && !loadingWebhook && (
                  <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <p className="text-xs text-amber-700 font-medium">
                      {tr ? 'Webhook URL hen\u00fcz ayarlanmam\u0131\u015f' : 'Webhook URL is not yet configured'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-orange-100 text-xs font-medium mb-1">
                  {tr ? 'Kolay Y\u00fckleme' : 'Easy Upload'}
                </p>
                <p className="text-xl font-bold">Excel / CSV</p>
              </div>
              <div className="bg-white/20 rounded-lg p-2">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100 text-xs font-medium mb-1">
                  {tr ? 'Otomatik S\u00fcre\u00e7ler' : 'Automated Workflows'}
                </p>
                <p className="text-xl font-bold">
                  {tr ? 'Otomasyon' : 'Automation'}
                </p>
              </div>
              <div className="bg-white/20 rounded-lg p-2">
                <PhoneCall className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-100 text-xs font-medium mb-1">
                  {tr ? 'Toplu \u0130\u015flem' : 'Bulk Processing'}
                </p>
                <p className="text-xl font-bold">
                  {tr ? 'H\u0131zl\u0131 & G\u00fcvenli' : 'Fast & Secure'}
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
              <div className="bg-gradient-to-r from-orange-600 to-amber-600 p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-sm">
                    <Upload className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {tr ? 'Dosya Y\u00fckle' : 'Upload File'}
                    </h2>
                    <p className="text-sm text-orange-50">
                      {tr
                        ? 'Anket arama verilerinizi i\u00e7eren Excel dosyan\u0131z\u0131 y\u00fckleyin'
                        : 'Upload your Excel file containing survey call data'}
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
                          ? 'Webhook URL hen\u00fcz ayarlanmam\u0131\u015f. Dosya g\u00f6nderilemez.'
                          : 'Webhook URL is not configured yet. Files cannot be sent.'}
                      </p>
                      {isSuperAdmin && (
                        <button
                          onClick={() => setShowSettings(true)}
                          className="mt-1 text-xs text-amber-700 underline hover:text-amber-900 transition-colors"
                        >
                          {tr ? 'Ayarlardan yap\u0131land\u0131r\u0131n' : 'Configure in settings'}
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
                      ? 'border-orange-500 bg-orange-50 scale-[1.02]'
                      : selectedFile
                        ? 'border-orange-400 bg-gradient-to-br from-orange-50 to-amber-50'
                        : 'border-slate-300 hover:border-orange-400 hover:bg-slate-50'
                    }
                  `}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleInputChange}
                  />

                  {selectedFile ? (
                    <div className="space-y-3">
                      <div className="w-16 h-16 mx-auto bg-gradient-to-br from-orange-500 to-amber-500 rounded-2xl flex items-center justify-center shadow-lg">
                        <FileSpreadsheet className="w-8 h-8 text-white" />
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
                        {tr ? 'Dosyay\u0131 Kald\u0131r' : 'Remove File'}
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
                            ? 'Dosya y\u00fcklemek i\u00e7in t\u0131klay\u0131n veya s\u00fcr\u00fckleyin'
                            : 'Click or drag file to upload'}
                        </p>
                        <p className="text-sm text-slate-500 mt-1">
                          {tr
                            ? 'Desteklenen formatlar: .xlsx, .xls, .csv'
                            : 'Supported formats: .xlsx, .xls, .csv'}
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
                      : 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 hover:shadow-xl hover:scale-[1.01]'
                    }
                  `}
                >
                  {uploadState.status === 'uploading' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {tr ? 'G\u00f6nderiliyor...' : 'Sending...'}
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      {tr ? 'Anket Arama S\u00fcrecini Ba\u015flat' : 'Start Survey Call Process'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-orange-600" />
                {tr ? 'Nas\u0131l \u00c7al\u0131\u015f\u0131r?' : 'How It Works?'}
              </h3>
              <div className="space-y-4">
                {[
                  {
                    step: '1',
                    title: tr ? 'Dosyan\u0131z\u0131 Haz\u0131rlay\u0131n' : 'Prepare Your File',
                    desc: tr
                      ? 'Anket arama bilgilerini i\u00e7eren Excel dosyan\u0131z\u0131 haz\u0131rlay\u0131n.'
                      : 'Prepare your Excel file containing survey call information.',
                    color: 'from-orange-500 to-orange-600',
                  },
                  {
                    step: '2',
                    title: tr ? 'Y\u00fckleyin' : 'Upload',
                    desc: tr
                      ? 'Dosyan\u0131z\u0131 s\u00fcr\u00fckle-b\u0131rak veya t\u0131klayarak y\u00fckleyin.'
                      : 'Upload your file by drag-and-drop or click.',
                    color: 'from-amber-500 to-amber-600',
                  },
                  {
                    step: '3',
                    title: tr ? 'S\u00fcreci Ba\u015flat\u0131n' : 'Start Process',
                    desc: tr
                      ? 'Buton ile g\u00f6nderin, otomasyon otomatik ba\u015flas\u0131n.'
                      : 'Click send, automation starts automatically.',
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

            {history.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
                <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <ArrowRight className="w-5 h-5 text-orange-600" />
                  {tr ? 'Son G\u00f6nderimler' : 'Recent Submissions'}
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
