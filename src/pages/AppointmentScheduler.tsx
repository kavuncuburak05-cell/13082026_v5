import { useState, useRef, useEffect } from 'react';
import { CalendarCheck, Upload, FileSpreadsheet, CheckCircle, AlertCircle, Send, Loader2, X, Clock, Users, Settings, Save, Link2, Eye, EyeOff, ArrowRight, Shield } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

interface UploadState {
  status: 'idle' | 'uploading' | 'success' | 'error';
  message?: string;
  fileName?: string;
  fileSize?: string;
}

export function AppointmentScheduler() {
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

  useEffect(() => {
    loadWebhookUrl();
  }, [userProfile?.tenant_id]);

  const loadWebhookUrl = async () => {
    if (!userProfile?.tenant_id) return;
    try {
      setLoadingWebhook(true);
      const { data, error } = await supabase
        .from('tenants')
        .select('appointment_webhook_url')
        .eq('id', userProfile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      const url = data?.appointment_webhook_url || '';
      setWebhookUrl(url);
      setWebhookInput(url);
    } catch (err) {
      console.error('Error loading webhook URL:', err);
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
        .update({ appointment_webhook_url: webhookInput.trim() })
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

  const isExcelFile = (file: File): boolean => {
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
    ];
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    return validTypes.includes(file.type) || validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
  };

  const handleFileSelect = (file: File) => {
    if (!isExcelFile(file)) {
      setUploadState({
        status: 'error',
        message: language === 'tr'
          ? 'Lütfen geçerli bir Excel veya CSV dosyası yükleyin (.xlsx, .xls, .csv)'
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
        message: language === 'tr'
          ? 'Webhook URL ayarlanmamış. Lütfen yöneticiye başvurun.'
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
        message: language === 'tr'
          ? 'Dosya başarıyla gönderildi! Randevu planlama süreci başlatıldı.'
          : 'File sent successfully! Appointment scheduling process started.',
        fileName: selectedFile.name,
      });

      setHistory(prev => [{
        fileName: selectedFile.name,
        date: new Date().toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US'),
        status: 'success',
      }, ...prev]);

      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error: any) {
      setUploadState({
        status: 'error',
        message: language === 'tr'
          ? `Gönderim sırasında bir hata oluştu: ${error.message}`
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
              <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-cyan-600 bg-clip-text text-transparent">
                {language === 'tr' ? 'Randevu Planla' : 'Schedule Appointment'}
              </h1>
              <p className="text-slate-600 mt-1 text-sm">
                {language === 'tr'
                  ? 'Excel dosyanızı yükleyerek otomatik randevu planlama sürecini başlatın'
                  : 'Start the automated appointment scheduling process by uploading your Excel file'}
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
                  {language === 'tr' ? 'Ayarlar' : 'Settings'}
                </button>
              )}
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-lg">
                <CalendarCheck className="w-6 h-6 text-white" />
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
                    {language === 'tr' ? 'Webhook Ayarları' : 'Webhook Settings'}
                    <span className="text-[10px] uppercase tracking-wider bg-amber-500 text-slate-900 px-2 py-0.5 rounded-full font-bold">
                      SuperAdmin
                    </span>
                  </h2>
                  <p className="text-sm text-slate-400">
                    {language === 'tr'
                      ? 'Randevu planlama için tetiklenecek webhook URL\'ini yapılandırın'
                      : 'Configure the webhook URL to be triggered for appointment scheduling'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    {language === 'tr' ? 'Webhook URL' : 'Webhook URL'}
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
                    {language === 'tr'
                      ? 'Excel dosyası yüklendiğinde bu URL tetiklenecektir. FormData olarak dosya ve kullanıcı bilgileri gönderilir.'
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
                        : 'bg-teal-600 text-white hover:bg-teal-700 shadow-lg hover:shadow-xl'
                    }`}
                  >
                    {savingWebhook ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {language === 'tr' ? 'Kaydet' : 'Save'}
                  </button>

                  {webhookSaveStatus === 'success' && (
                    <span className="flex items-center gap-1 text-sm text-emerald-600 font-medium animate-fadeIn">
                      <CheckCircle className="w-4 h-4" />
                      {language === 'tr' ? 'Kaydedildi' : 'Saved'}
                    </span>
                  )}
                  {webhookSaveStatus === 'error' && (
                    <span className="flex items-center gap-1 text-sm text-red-600 font-medium animate-fadeIn">
                      <AlertCircle className="w-4 h-4" />
                      {language === 'tr' ? 'Hata oluştu' : 'Error occurred'}
                    </span>
                  )}
                </div>

                {webhookUrl && (
                  <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <p className="text-xs text-emerald-700 font-medium">
                      {language === 'tr' ? 'Webhook URL aktif ve yapılandırılmış' : 'Webhook URL is active and configured'}
                    </p>
                  </div>
                )}

                {!webhookUrl && !loadingWebhook && (
                  <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <p className="text-xs text-amber-700 font-medium">
                      {language === 'tr' ? 'Webhook URL henüz ayarlanmamış' : 'Webhook URL is not yet configured'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-teal-500 to-teal-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-teal-100 text-xs font-medium mb-1">
                  {language === 'tr' ? 'Kolay Yükleme' : 'Easy Upload'}
                </p>
                <p className="text-xl font-bold">Excel / CSV</p>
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
                  {language === 'tr' ? 'Otomatik Süreçler' : 'Automated Workflows'}
                </p>
                <p className="text-xl font-bold">
                  {language === 'tr' ? 'Otomasyon' : 'Automation'}
                </p>
              </div>
              <div className="bg-white/20 rounded-lg p-2">
                <CalendarCheck className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl shadow-lg p-5 text-white transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-100 text-xs font-medium mb-1">
                  {language === 'tr' ? 'Toplu İşlem' : 'Bulk Processing'}
                </p>
                <p className="text-xl font-bold">
                  {language === 'tr' ? 'Hızlı & Güvenli' : 'Fast & Secure'}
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
                      {language === 'tr' ? 'Dosya Yükle' : 'Upload File'}
                    </h2>
                    <p className="text-sm text-teal-50">
                      {language === 'tr'
                        ? 'Randevu verilerinizi içeren Excel dosyanızı yükleyin'
                        : 'Upload your Excel file containing appointment data'}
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
                        {language === 'tr'
                          ? 'Webhook URL henüz ayarlanmamış. Dosya gönderilemez.'
                          : 'Webhook URL is not configured yet. Files cannot be sent.'}
                      </p>
                      {isSuperAdmin && (
                        <button
                          onClick={() => setShowSettings(true)}
                          className="mt-1 text-xs text-amber-700 underline hover:text-amber-900 transition-colors"
                        >
                          {language === 'tr' ? 'Ayarlardan yapılandırın' : 'Configure in settings'}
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
                    accept=".xlsx,.xls,.csv"
                    onChange={handleInputChange}
                  />

                  {selectedFile ? (
                    <div className="space-y-3">
                      <div className="w-16 h-16 mx-auto bg-gradient-to-br from-teal-500 to-cyan-500 rounded-2xl flex items-center justify-center shadow-lg">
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
                        {language === 'tr' ? 'Dosyayı Kaldır' : 'Remove File'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="w-16 h-16 mx-auto bg-gradient-to-br from-slate-200 to-slate-300 rounded-2xl flex items-center justify-center transition-all">
                        <Upload className="w-8 h-8 text-slate-500" />
                      </div>
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {language === 'tr'
                            ? 'Dosya yüklemek için tıklayın veya sürükleyin'
                            : 'Click or drag file to upload'}
                        </p>
                        <p className="text-sm text-slate-500 mt-1">
                          {language === 'tr'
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
                      : 'bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 hover:shadow-xl hover:scale-[1.01]'
                    }
                  `}
                >
                  {uploadState.status === 'uploading' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {language === 'tr' ? 'Gönderiliyor...' : 'Sending...'}
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      {language === 'tr' ? 'Randevu Sürecini Başlat' : 'Start Appointment Process'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-teal-600" />
                {language === 'tr' ? 'Nasıl Çalışır?' : 'How It Works?'}
              </h3>
              <div className="space-y-4">
                {[
                  {
                    step: '1',
                    title: language === 'tr' ? 'Dosyanızı Hazırlayın' : 'Prepare Your File',
                    desc: language === 'tr'
                      ? 'Randevu bilgilerini içeren Excel dosyanızı hazırlayın.'
                      : 'Prepare your Excel file containing appointment information.',
                    color: 'from-teal-500 to-teal-600',
                  },
                  {
                    step: '2',
                    title: language === 'tr' ? 'Yükleyin' : 'Upload',
                    desc: language === 'tr'
                      ? 'Dosyanızı sürükle-bırak veya tıklayarak yükleyin.'
                      : 'Upload your file by drag-and-drop or click.',
                    color: 'from-cyan-500 to-cyan-600',
                  },
                  {
                    step: '3',
                    title: language === 'tr' ? 'Süreci Başlatın' : 'Start Process',
                    desc: language === 'tr'
                      ? 'Buton ile gönderin, otomasyon otomatik başlasın.'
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
                  <ArrowRight className="w-5 h-5 text-teal-600" />
                  {language === 'tr' ? 'Son Gönderimler' : 'Recent Submissions'}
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
