import { Upload, Shield, Zap, FileSpreadsheet, FileText, MessageSquare, Download, Eye, Clock, CheckCircle, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

interface AnalysisSession {
  id: string;
  email: string;
  count: number;
  lastUpdate: string;
  firstUpdate: string;
  status: 'active' | 'completed' | 'failed';
  source_type?: string;
  session_name?: string;
}

export function StartAnalysis() {
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const canCreate = hasPermission('sanalyzer.start_analysis.create');
  const navigate = useNavigate();
  const [showPreview, setShowPreview] = useState(false);
  const [isTriggering, setIsTriggering] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [excelEmail, setExcelEmail] = useState('');
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [currentChatflowId, setCurrentChatflowId] = useState<string>('');
  const [flowiseError, setFlowiseError] = useState<string | null>(null);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  const [showWorkflowModal, setShowWorkflowModal] = useState(false);
  const [workflowFile, setWorkflowFile] = useState<File | null>(null);
  const [workflowType, setWorkflowType] = useState<'workflow1' | 'workflow2'>('workflow1');
  const [isWorkflowTriggering, setIsWorkflowTriggering] = useState(false);

  const [analysisSessions, setAnalysisSessions] = useState<AnalysisSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [showLoadingModal, setShowLoadingModal] = useState(false);
  const [pollingEmail, setPollingEmail] = useState<string>('');
  const [pollingCount, setPollingCount] = useState(0);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (user && userProfile) {
      fetchAnalysisSessions();

      // Realtime updates için subscription
      const subscription = supabase
        .channel('analysis_sessions_channel')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'analysis_sessions',
          },
          () => {
            console.log('Analysis session changed, refreshing list...');
            fetchAnalysisSessions();
            setCurrentPage(1);
          }
        )
        .subscribe();

      // Auto-refresh her 5 saniyede bir (1 dakika kontrolü için daha sık kontrol)
      const refreshInterval = setInterval(() => {
        console.log('Auto-refreshing analysis sessions...');
        fetchAnalysisSessions();
      }, 5000);

      return () => {
        subscription.unsubscribe();
        clearInterval(refreshInterval);
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
        }
      };
    }
  }, [user, userProfile]);

  const fetchAnalysisSessions = async () => {
    setLoadingSessions(true);
    try {
      if (!user?.email) {
        setLoadingSessions(false);
        return;
      }

      let query = supabase
        .from('analysis_sessions')
        .select('*')
        .order('created_at', { ascending: false });

      if (userProfile?.role === 'admin' || userProfile?.role === 'superadmin') {
        query = query.eq('tenant_id', userProfile.tenant_id);
      } else {
        query = query.eq('user_email', user.email.toLowerCase());
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching analysis sessions:', error);
        return;
      }

      // Her session için gerçek aday sayısını database'den al
      const sessionsWithCount = await Promise.all(
        (data || []).map(async (session: any) => {
          const { count } = await supabase
            .from('candidate_analysis_results')
            .select('*', { count: 'exact', head: true })
            .eq('session_id', session.id);

          // Son güncelleme zamanına göre status kontrolü
          const lastUpdateTime = new Date(session.updated_at).getTime();
          const now = Date.now();
          const timeSinceUpdate = now - lastUpdateTime;

          // 1 dakikadan fazla güncelleme yoksa ve active ise tamamlandı olarak işaretle
          let status = session.status;
          if (status === 'active' && timeSinceUpdate > 60 * 1000) {
            // Database'de güncelle
            await supabase
              .from('analysis_sessions')
              .update({
                status: 'completed',
                completed_at: new Date().toISOString()
              })
              .eq('id', session.id);
            status = 'completed';
          }

          return {
            id: session.id,
            email: session.user_email,
            count: count || 0,
            lastUpdate: session.updated_at,
            firstUpdate: session.created_at,
            status: status,
            source_type: session.source_type,
            session_name: session.session_name,
          };
        })
      );

      setAnalysisSessions(sessionsWithCount);
    } catch (error) {
      console.error('Exception fetching sessions:', error);
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleDownloadTemplate = () => {
    const link = document.createElement('a');
    link.href = '/Excel_Template.pdf';
    link.download = 'CV_Analiz_Sablonu.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const triggerFlowiseWorkflow = async (chatflowId: string, email?: string, file?: File) => {
    try {
      setIsTriggering(true);

      // Create a new session if this is an Excel upload
      let sessionId: string | null = null;
      if (email && file && userProfile) {
        const normalizedEmail = email.trim().toLowerCase();
        const sessionName = `${file.name} - ${new Date().toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')}`;

        const { data: newSession, error: sessionError } = await supabase
          .from('analysis_sessions')
          .insert({
            user_email: normalizedEmail,
            tenant_id: userProfile.tenant_id,
            session_name: sessionName,
            source_type: 'excel',
            status: 'active',
            total_candidates: 0,
          })
          .select()
          .single();

        if (sessionError) {
          console.error('Error creating session:', sessionError);
        } else {
          sessionId = newSession?.id;
          console.log('Created new session:', sessionId);
        }
      }

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const proxyUrl = `${supabaseUrl}/functions/v1/flowise-proxy/api/v1/prediction/${chatflowId}`;

      let body: string | FormData;
      let headers: Record<string, string> = {
        'Authorization': `Bearer ${supabaseKey}`,
        'X-Tenant-Id': userProfile?.tenant_id || 'default-tenant',
      };

      if (email && file) {
        const normalizedEmail = email.trim().toLowerCase();
        const formData = new FormData();
        formData.append('form[mail]', normalizedEmail);
        formData.append('form[User_Email]', normalizedEmail);
        formData.append('form[User_ID]', userProfile?.id || '');
        formData.append('form[uploadedFile]', file, file.name);
        if (sessionId) {
          formData.append('form[session_id]', sessionId);
        }
        body = formData;
      } else {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify({
          question: language === 'tr' ? 'Analizi başlat' : 'Start analysis',
          overrideConfig: {
            sessionId: `analysis-${Date.now()}`
          }
        });
      }

      // Eğer email varsa, hemen analiz sonuçları sayfasına yönlendir
      if (email) {
        const normalizedEmail = email.trim().toLowerCase();
        console.log('Redirecting to analysis results with email:', normalizedEmail);
        console.log('Current tenant_id:', userProfile?.tenant_id);

        setShowExcelModal(false);
        setExcelEmail('');
        setExcelFile(null);
        setFlowiseError(null);

        // Hemen sonuçlar sayfasına yönlendir, polling orada yapılacak
        navigate(`/analysis-results?polling=true&email=${encodeURIComponent(normalizedEmail)}`);
      }

      // Şimdi Flowise'a isteği gönder (arka planda)
      // WORKER_LIMIT hatasını handle et - eğer timeout olursa polling devam eder
      fetch(proxyUrl, {
        method: 'POST',
        headers,
        body
      }).then(async (response) => {
        // Handle 202 Accepted (timeout but still processing)
        if (response.status === 202) {
          console.warn('⚠️ Request timeout, but processing in background - polling will handle completion');
          return;
        }

        if (!response.ok) {
          const errorData = await response.json();
          console.error('Flowise error:', errorData);
          console.error('Response status:', response.status);

          // Extract meaningful error message from Flowise response
          let errorMessage = errorData?.error || errorData?.message || errorData?.details || 'Bilinmeyen hata';

          // If errorData has nested error object, try to get it
          if (errorData?.error && typeof errorData.error === 'object') {
            errorMessage = errorData.error.message || errorData.error.details || JSON.stringify(errorData.error);
          }

          // Check if error message contains critical keywords
          const errorLower = errorMessage.toLowerCase();
          const isCriticalError = errorLower.includes('overloaded') ||
                                  errorLower.includes('rate limit') ||
                                  errorLower.includes('quota') ||
                                  errorLower.includes('unavailable') ||
                                  errorLower.includes('service error');

          // For ALL errors, show error
          console.error(`🚨 Error from Flowise: ${errorMessage}`);
          setFlowiseError(errorMessage);
          return;
        }

        const data = await response.json();
        console.log('✅ Workflow triggered successfully:', data);
        console.log('🔍 Data type:', typeof data);
        console.log('🔍 Data keys:', data ? Object.keys(data) : 'null');
        console.log('🔍 Full response:', JSON.stringify(data, null, 2));

        // Check if response contains analysis results (json_result, json_result_2, OR text field)
        const hasResults = data && (data.json_result || data.json_result_2 || data.text);

        if (hasResults && email) {
          console.log('🎯 Detected analysis results in response, triggering webhook...');

          const webhookUrl = `${supabaseUrl}/functions/v1/flowise-webhook`;
          const webhookPayload = {
            ...data,
            User_Email: email,
            User_ID: userProfile?.id || null,
          };

          console.log('📤 Sending webhook payload:', JSON.stringify(webhookPayload, null, 2).substring(0, 500) + '...');

          fetch(webhookUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify(webhookPayload),
          })
            .then(async (webhookResponse) => {
              const webhookText = await webhookResponse.text();
              console.log('✅ Webhook triggered, status:', webhookResponse.status);
              console.log('📝 Webhook response:', webhookText);
            })
            .catch((webhookError) => {
              console.error('❌ Webhook error:', webhookError);
            });
        } else {
          console.warn('⚠️ Webhook NOT triggered. Reasons:');
          console.warn('  - data exists?', !!data);
          console.warn('  - has json_result or text?', hasResults);
          console.warn('  - email exists?', !!email);
          console.warn('  - Full data:', data);
        }
      }).catch((error) => {
        console.error('❌ Flowise workflow error:', error);

        // Format error message nicely
        let displayMessage = error.message || 'Bilinmeyen hata';

        // Try to parse if it's a JSON string
        try {
          const parsed = JSON.parse(displayMessage);
          displayMessage = parsed.error || parsed.message || parsed.details || displayMessage;
        } catch {
          // Not JSON, use as is
        }

        // Show error
        setFlowiseError(displayMessage);
      });

      // Email yoksa sadece uyarı göster
      if (!email) {
        setShowExcelModal(false);
        setExcelEmail('');
        setExcelFile(null);
        setIsTriggering(false);
        alert(language === 'tr' ? 'Analiz başlatıldı!' : 'Analysis started!');
      }

      setIsTriggering(false);
    } catch (error) {
      console.error('Flowise workflow hatası:', error);
      alert(language === 'tr'
        ? `Bir hata oluştu: ${error instanceof Error ? error.message : 'Bilinmeyen hata'}`
        : `An error occurred: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      setIsTriggering(false);
    }
  };

  const analysisOptions = [
    {
      id: 'excel' as const,
      icon: FileSpreadsheet,
      title: language === 'tr' ? 'Excel Data Analizi' : 'Excel Data Analysis',
      description: language === 'tr'
        ? 'Excel dosyalarınızdaki verileri analiz edin'
        : 'Analyze data from your Excel files',
      color: 'from-green-50 to-emerald-50',
      iconBg: 'bg-green-100',
      iconColor: 'text-green-600',
      buttonColor: 'bg-green-600 hover:bg-green-700',
      chatflowId: '9251001f-27c3-4ac1-b48c-bfdf81f091e7',
      hasTemplate: true
    },
    {
      id: 'pdf' as const,
      icon: FileText,
      title: language === 'tr' ? 'PDF CV Analizi' : 'PDF CV Analysis',
      description: language === 'tr'
        ? 'PDF formatındaki CV\'leri analiz edin'
        : 'Analyze CVs in PDF format',
      color: 'from-blue-50 to-indigo-50',
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600',
      buttonColor: 'bg-blue-600 hover:bg-blue-700',
      chatflowId: '04be7442-8131-489f-ab29-41237b489b29',
      isSimpleTest: true
    },
    {
      id: 'whatsapp' as const,
      icon: MessageSquare,
      title: language === 'tr' ? 'WhatsApp Bot Analizi' : 'WhatsApp Bot Analysis',
      description: language === 'tr'
        ? 'WhatsApp üzerinden aday analizi yapın'
        : 'Analyze candidates via WhatsApp',
      color: 'from-emerald-50 to-teal-50',
      iconBg: 'bg-emerald-100',
      iconColor: 'text-emerald-600',
      buttonColor: 'bg-emerald-600 hover:bg-emerald-700',
      chatflowId: '04be7442-8131-489f-ab29-41237b489b29'
    }
  ];

  const handleStartAnalysis = async (optionId: 'excel' | 'pdf' | 'whatsapp', chatflowId: string) => {
    if (optionId === 'excel') {
      setCurrentChatflowId(chatflowId);
      setExcelEmail(userProfile?.email || '');
      setShowExcelModal(true);
    } else if (optionId === 'pdf') {
      setShowPdfModal(true);
    } else {
      await triggerFlowiseWorkflow(chatflowId);
    }
  };

  const startPolling = (email: string) => {
    setPollingCount(0);
    const interval = setInterval(async () => {
      try {
        const normalizedEmail = email.trim().toLowerCase();
        const { data, error } = await supabase
          .from('candidate_analysis_results')
          .select('*')
          .eq('user_email', normalizedEmail)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error('Polling error:', error);
          return;
        }

        if (data) {
          console.log('Analysis result found!', data);
          stopPolling();
          setShowLoadingModal(false);
          navigate(`/analysis-results?email=${encodeURIComponent(normalizedEmail)}`);
        } else {
          setPollingCount((prev) => prev + 1);
        }
      } catch (error) {
        console.error('Polling exception:', error);
      }
    }, 5000);

    pollingIntervalRef.current = interval;
  };

  const stopPolling = () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    setPollingCount(0);
  };

  const handlePdfSubmit = async () => {
    if (!pdfFile) {
      alert(language === 'tr' ? 'Lütfen PDF dosyası seçin' : 'Please select a PDF file');
      return;
    }

    try {
      setIsTriggering(true);

      const normalizedEmail = userProfile?.email?.trim().toLowerCase() || '';

      // Create a new session for PDF upload
      let sessionId: string | null = null;
      if (userProfile) {
        const sessionName = `${pdfFile.name} - ${new Date().toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')}`;

        const { data: newSession, error: sessionError } = await supabase
          .from('analysis_sessions')
          .insert({
            user_email: normalizedEmail,
            tenant_id: userProfile.tenant_id,
            session_name: sessionName,
            source_type: 'pdf',
            status: 'active',
            total_candidates: 0,
          })
          .select()
          .single();

        if (sessionError) {
          console.error('Error creating session:', sessionError);
        } else {
          sessionId = newSession?.id;
          console.log('Created new PDF session:', sessionId);
        }
      }

      const webhookUrl = 'https://primary-production-4731.up.railway.app/webhook-test/e55fe7ef-593b-45d6-830e-c3938123461d';

      const formData = new FormData();
      formData.append('mail', normalizedEmail);
      formData.append('User_Email', normalizedEmail);
      formData.append('User_ID', userProfile?.id || '');
      formData.append('tenant_id', userProfile?.tenant_id || '');
      if (sessionId) {
        formData.append('session_id', sessionId);
      }
      formData.append('file', pdfFile, pdfFile.name);

      setShowPdfModal(false);
      setPdfFile(null);
      setFlowiseError(null);

      // Loading modal göster ve polling başlat
      setPollingEmail(normalizedEmail);
      setShowLoadingModal(true);
      startPolling(normalizedEmail);

      // Webhook'u arka planda tetikle
      fetch(webhookUrl, {
        method: 'POST',
        body: formData,
      }).then(async (response) => {
        if (!response.ok) {
          console.error('PDF webhook trigger failed');
          stopPolling();
          setShowLoadingModal(false);
          setFlowiseError(language === 'tr' ? 'PDF analizi tetiklenemedi' : 'Failed to trigger PDF analysis');
        } else {
          console.log('PDF webhook triggered successfully');
        }
      }).catch((error) => {
        console.error('PDF webhook error:', error);
        stopPolling();
        setShowLoadingModal(false);
        setFlowiseError(language === 'tr' ? 'Bir hata oluştu' : 'An error occurred');
      });

      setIsTriggering(false);
    } catch (error) {
      console.error('PDF webhook error:', error);
      setFlowiseError(language === 'tr'
        ? 'Bir hata oluştu: ' + (error instanceof Error ? error.message : 'Bilinmeyen hata')
        : 'An error occurred: ' + (error instanceof Error ? error.message : 'Unknown error'));
      setIsTriggering(false);
    }
  };

  const handleExcelSubmit = async () => {
    if (!excelEmail || !excelFile) {
      alert(language === 'tr' ? 'Lütfen email ve Excel dosyası seçin' : 'Please provide email and Excel file');
      return;
    }

    // Validate email matches logged-in user
    const normalizedInputEmail = excelEmail.trim().toLowerCase();
    const normalizedUserEmail = userProfile?.email.trim().toLowerCase();

    if (normalizedInputEmail !== normalizedUserEmail) {
      alert(language === 'tr'
        ? 'Sadece kendi email adresinizi kullanabilirsiniz!'
        : 'You can only use your own email address!');
      return;
    }

    await triggerFlowiseWorkflow(currentChatflowId, excelEmail, excelFile);
  };

  const handleWorkflowOpen = (type: 'workflow1' | 'workflow2') => {
    setWorkflowType(type);
    setShowWorkflowModal(true);
  };

  const handleWorkflowSubmit = async () => {
    if (!workflowFile) {
      alert(language === 'tr' ? 'Lütfen Excel dosyası seçin' : 'Please select an Excel file');
      return;
    }

    setIsWorkflowTriggering(true);

    try {
      const normalizedEmail = userProfile?.email?.trim().toLowerCase() || '';

      // Create a new session
      let sessionId: string | null = null;
      if (userProfile) {
        const sessionName = `${workflowFile.name} - ${new Date().toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')}`;

        const { data: newSession, error: sessionError } = await supabase
          .from('analysis_sessions')
          .insert({
            user_email: normalizedEmail,
            tenant_id: userProfile.tenant_id,
            session_name: sessionName,
            source_type: workflowType === 'workflow1' ? 'kariyer_net' : 'secretcv',
            status: 'active',
            total_candidates: 0,
          })
          .select()
          .single();

        if (sessionError) {
          console.error('Error creating session:', sessionError);
        } else {
          sessionId = newSession?.id;
          console.log('Created new workflow session:', sessionId);
        }
      }

      const formData = new FormData();
      formData.append('form[mail]', normalizedEmail);
      formData.append('form[User_Email]', normalizedEmail);
      formData.append('form[User_ID]', userProfile?.id || '');
      formData.append('form[uploadedFile]', workflowFile, workflowFile.name);
      formData.append('tenant_id', userProfile?.tenant_id || '');
      formData.append('workflow_type', workflowType);
      if (sessionId) {
        formData.append('session_id', sessionId);
      }

      const webhookUrl = workflowType === 'workflow1'
        ? 'https://primary-production-4731.up.railway.app/webhook/ad114973-bc87-4e1b-8fc3-5968c75812f3'
        : 'https://primary-production-4731.up.railway.app/webhook/29085e4e-e1b0-4020-ae3a-51b4cd48b56c';

      setShowWorkflowModal(false);
      setWorkflowFile(null);
      setFlowiseError(null);

      // Loading modal göster ve polling başlat
      setPollingEmail(normalizedEmail);
      setShowLoadingModal(true);
      startPolling(normalizedEmail);

      // Webhook'u arka planda tetikle
      fetch(webhookUrl, {
        method: 'POST',
        body: formData,
      }).then(async (response) => {
        if (!response.ok) {
          console.error('Workflow trigger failed');
          stopPolling();
          setShowLoadingModal(false);
          setFlowiseError(language === 'tr' ? 'Workflow tetiklenemedi' : 'Failed to trigger workflow');
        } else {
          console.log('Workflow triggered successfully');
        }
      }).catch((error) => {
        console.error('Workflow trigger error:', error);
        stopPolling();
        setShowLoadingModal(false);
        setFlowiseError(language === 'tr' ? 'Bir hata oluştu' : 'An error occurred');
      });

      setIsWorkflowTriggering(false);
    } catch (error) {
      console.error('Workflow trigger error:', error);
      setFlowiseError(language === 'tr'
        ? 'Süreç tetiklenirken hata oluştu: ' + (error instanceof Error ? error.message : 'Bilinmeyen hata')
        : 'Error triggering workflow: ' + (error instanceof Error ? error.message : 'Unknown error'));
      setIsWorkflowTriggering(false);
    }
  };


  return (
    <div>
      <div className="max-w-7xl mx-auto py-2">

        <div className="grid md:grid-cols-3 gap-8 mb-12">
        {analysisOptions.map((option) => {
          const Icon = option.icon;
          return (
            <div
              key={option.id}
              className="group relative bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden hover:shadow-2xl transition-all duration-500 hover:-translate-y-2"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-white via-white to-slate-50 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

              <div className="relative">
                <div className={`bg-gradient-to-br ${option.color} p-8 text-center relative overflow-hidden`}>
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700"></div>
                  <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12 group-hover:scale-150 transition-transform duration-700"></div>

                  <div className="relative">
                    <div className={`w-20 h-20 ${option.iconBg} rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg group-hover:scale-110 group-hover:rotate-6 transition-all duration-500`}>
                      <Icon className={`w-10 h-10 ${option.iconColor}`} />
                    </div>
                    <h3 className="text-2xl font-bold text-slate-900 mb-3">
                      {option.title}
                    </h3>
                    <p className="text-slate-700 text-sm leading-relaxed">
                      {option.description}
                    </p>
                  </div>
                </div>

                <div className="p-6 space-y-3">
                  {option.id === 'excel' ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => handleWorkflowOpen('workflow1')}
                          disabled={isWorkflowTriggering}
                          className="inline-flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-3 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                        >
                          <Zap className="w-4 h-4" />
                          Kariyer.Net
                        </button>
                        <button
                          onClick={() => handleWorkflowOpen('workflow2')}
                          disabled={isWorkflowTriggering}
                          className="inline-flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-3 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                        >
                          <Zap className="w-4 h-4" />
                          SecretCV
                        </button>
                      </div>
                      {option.hasTemplate && (
                        <button
                          onClick={() => setShowPreview(!showPreview)}
                          className="w-full inline-flex items-center justify-center gap-2 bg-slate-50 text-slate-700 border-2 border-slate-200 px-6 py-3 rounded-xl font-semibold transition-all hover:bg-slate-100 hover:border-slate-300"
                        >
                          <FileSpreadsheet className="w-4 h-4" />
                          {language === 'tr' ? (showPreview ? 'Önizlemeyi Gizle' : 'Şablonu Görüntüle') : (showPreview ? 'Hide Preview' : 'View Template')}
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      onClick={() => handleStartAnalysis(option.id, option.chatflowId)}
                      disabled={isTriggering || !canCreate}
                      className={`w-full inline-flex items-center justify-center gap-2 ${option.buttonColor} text-white px-6 py-3 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none`}
                    >
                      <Zap className="w-5 h-5" />
                      {!canCreate ? (language === 'tr' ? 'Yetkiniz Yok' : 'No Permission') : (language === 'tr' ? 'Analizi Başlat' : 'Start Analysis')}
                    </button>
                  )}
                </div>

                <div className="px-6 pb-6">
                  <div className="flex items-center justify-center gap-6 text-xs">
                    <div className="flex items-center gap-2 text-slate-600">
                      <div className="w-8 h-8 bg-green-50 rounded-full flex items-center justify-center">
                        <Shield className="w-4 h-4 text-green-600" />
                      </div>
                      <span className="font-medium">{language === 'tr' ? 'Güvenli' : 'Secure'}</span>
                    </div>
                    <div className="w-px h-8 bg-slate-200"></div>
                    <div className="flex items-center gap-2 text-slate-600">
                      <div className="w-8 h-8 bg-amber-50 rounded-full flex items-center justify-center">
                        <Zap className="w-4 h-4 text-amber-600" />
                      </div>
                      <span className="font-medium">{language === 'tr' ? 'Hızlı' : 'Fast'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

        {showPreview && (
          <div className="mb-12 bg-white rounded-3xl shadow-2xl p-8 border border-slate-200">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center">
                  <FileSpreadsheet className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900">
                  {language === 'tr' ? 'Şablon Önizlemesi' : 'Template Preview'}
                </h3>
              </div>
              <button
                onClick={() => setShowPreview(false)}
                className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
              >
                <span className="text-2xl">×</span>
              </button>
            </div>
            <div className="border-2 border-slate-200 rounded-2xl overflow-hidden shadow-inner">
              <iframe
                src="/Excel_Template.pdf"
                className="w-full h-[600px]"
                title="Template Preview"
              />
            </div>
            <div className="mt-6 text-center">
              <button
                onClick={handleDownloadTemplate}
                className="inline-flex items-center justify-center gap-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white px-8 py-4 rounded-xl font-semibold transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
              >
                <Download className="w-5 h-5" />
                {language === 'tr' ? 'PDF Olarak İndir' : 'Download as PDF'}
              </button>
            </div>
          </div>
        )}

      </div>

      {showExcelModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-gray-900">
                {language === 'tr' ? 'Excel Analizi Başlat' : 'Start Excel Analysis'}
              </h3>
              <button
                onClick={() => setShowExcelModal(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {language === 'tr' ? 'Email Adresi' : 'Email Address'}
                </label>
                <input
                  type="email"
                  value={excelEmail}
                  readOnly
                  placeholder={language === 'tr' ? 'ornek@email.com' : 'example@email.com'}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-gray-50 text-gray-600 cursor-not-allowed"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {language === 'tr' ? 'Giriş yaptığınız email adresi otomatik kullanılır' : 'Your logged-in email address is used automatically'}
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {language === 'tr' ? 'Excel Dosyası' : 'Excel File'}
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
                {excelFile && (
                  <p className="mt-2 text-sm text-gray-600">
                    {language === 'tr' ? 'Seçilen dosya:' : 'Selected file:'} {excelFile.name}
                  </p>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowExcelModal(false)}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all"
                >
                  {language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
                <button
                  onClick={handleExcelSubmit}
                  disabled={isTriggering || !excelEmail || !excelFile}
                  className="flex-1 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isTriggering ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      {language === 'tr' ? 'Başlatılıyor...' : 'Starting...'}
                    </div>
                  ) : (
                    language === 'tr' ? 'Başlat' : 'Start'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPdfModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-gray-900">
                {language === 'tr' ? 'PDF CV Analizi Başlat' : 'Start PDF CV Analysis'}
              </h3>
              <button
                onClick={() => setShowPdfModal(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {language === 'tr' ? 'Email Adresi' : 'Email Address'}
                </label>
                <input
                  type="email"
                  value={userProfile?.email || ''}
                  readOnly
                  placeholder={language === 'tr' ? 'ornek@email.com' : 'example@email.com'}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-gray-50 text-gray-600 cursor-not-allowed"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {language === 'tr' ? 'Giriş yaptığınız email adresi otomatik kullanılır' : 'Your logged-in email address is used automatically'}
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {language === 'tr' ? 'PDF Dosyası' : 'PDF File'}
                </label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                {pdfFile && (
                  <p className="mt-2 text-sm text-gray-600">
                    {language === 'tr' ? 'Seçilen dosya:' : 'Selected file:'} {pdfFile.name}
                  </p>
                )}
              </div>

              <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
                <p className="text-sm text-gray-700">
                  {language === 'tr'
                    ? 'PDF dosyanız analiz edilecek ve sonuçlar size gönderilecektir.'
                    : 'Your PDF file will be analyzed and results will be sent to you.'}
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowPdfModal(false)}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all"
                >
                  {language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
                <button
                  onClick={handlePdfSubmit}
                  disabled={isTriggering || !pdfFile}
                  className="flex-1 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isTriggering ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      {language === 'tr' ? 'Başlatılıyor...' : 'Starting...'}
                    </div>
                  ) : (
                    language === 'tr' ? 'Başlat' : 'Start'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showWorkflowModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-gray-900">
                {language === 'tr' ? 'Süreci Tetikle' : 'Trigger Workflow'}
              </h3>
              <button
                onClick={() => setShowWorkflowModal(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-gradient-to-r from-purple-50 to-orange-50 p-4 rounded-xl border border-purple-200">
                <p className="text-sm text-gray-700 font-semibold">
                  {language === 'tr'
                    ? `Seçili süreç: ${workflowType === 'workflow1' ? 'Kariyer.Net' : 'SecretCV'}`
                    : `Selected workflow: ${workflowType === 'workflow1' ? 'Kariyer.Net' : 'SecretCV'}`}
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  {language === 'tr' ? 'Excel Dosyası' : 'Excel File'}
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setWorkflowFile(e.target.files?.[0] || null)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
                {workflowFile && (
                  <p className="mt-2 text-sm text-gray-600">
                    {language === 'tr' ? 'Seçilen dosya:' : 'Selected file:'} {workflowFile.name}
                  </p>
                )}
              </div>

              <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
                <p className="text-sm text-gray-700">
                  {language === 'tr'
                    ? 'Email ve kullanıcı bilgileriniz otomatik olarak gönderilecektir.'
                    : 'Your email and user information will be sent automatically.'}
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowWorkflowModal(false)}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all"
                >
                  {language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
                <button
                  onClick={handleWorkflowSubmit}
                  disabled={isWorkflowTriggering || !workflowFile}
                  className={`flex-1 px-6 py-3 ${
                    workflowType === 'workflow1'
                      ? 'bg-purple-600 hover:bg-purple-700'
                      : 'bg-orange-600 hover:bg-orange-700'
                  } text-white rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isWorkflowTriggering ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      {language === 'tr' ? 'Tetikleniyor...' : 'Triggering...'}
                    </div>
                  ) : (
                    language === 'tr' ? 'Tetikle' : 'Trigger'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Analysis Sessions Tracker */}
      <div className="max-w-7xl mx-auto mt-12">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-sky-600 to-cyan-500 px-6 py-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-6 h-6" />
              {language === 'tr' ? 'Başlatılan Analizler' : 'Started Analyses'}
            </h2>
            <p className="text-blue-100 text-sm mt-1">
              {language === 'tr'
                ? 'Tüm analiz oturumlarınızı buradan takip edebilirsiniz'
                : 'Track all your analysis sessions here'}
            </p>
          </div>

          <div className="p-6">
            {loadingSessions ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>
            ) : analysisSessions.length === 0 ? (
              <div className="text-center py-12">
                <FileSpreadsheet className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 text-lg font-medium">
                  {language === 'tr' ? 'Henüz analiz başlatılmadı' : 'No analyses started yet'}
                </p>
                <p className="text-gray-400 text-sm mt-2">
                  {language === 'tr'
                    ? 'Yukarıdaki seçeneklerden birini kullanarak analiz başlatabilirsiniz'
                    : 'You can start an analysis using one of the options above'}
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {analysisSessions
                    .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                    .map((session, index) => (
                      <div
                        key={index}
                        className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <div className="bg-blue-100 p-2 rounded-lg">
                                <FileText className="w-5 h-5 text-blue-600" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <h3 className="font-semibold text-gray-900">{session.email}</h3>
                                  {session.source_type === 'kariyer_net' && (
                                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-purple-100 text-purple-700">
                                      Kariyer.Net
                                    </span>
                                  )}
                                  {session.source_type === 'secretcv' && (
                                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-orange-100 text-orange-700">
                                      SecretCV
                                    </span>
                                  )}
                                  {session.source_type === 'excel' && (
                                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-700">
                                      Excel
                                    </span>
                                  )}
                                </div>
                                {session.session_name && (
                                  <p className="text-sm text-gray-600 mb-1">{session.session_name}</p>
                                )}
                                <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-4 h-4" />
                                    {new Date(session.lastUpdate).toLocaleString(
                                      language === 'tr' ? 'tr-TR' : 'en-US'
                                    )}
                                  </span>
                                  {session.status === 'active' && (
                                    <span className="flex items-center gap-1 text-green-600 font-medium">
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                      {language === 'tr' ? 'Analiz başlatıldı' : 'Analysis started'}
                                    </span>
                                  )}
                                  {session.status === 'completed' && (
                                    <span className="flex items-center gap-1 text-green-600 font-semibold">
                                      <CheckCircle className="w-4 h-4" />
                                      {language === 'tr' ? 'Tamamlandı' : 'Completed'}
                                    </span>
                                  )}
                                  {session.status === 'failed' && (
                                    <span className="flex items-center gap-1 text-red-600">
                                      <CheckCircle className="w-4 h-4" />
                                      {language === 'tr' ? 'Başarısız' : 'Failed'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => navigate('/analysis-results')}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                            {language === 'tr' ? 'Sonuçları Gör' : 'View Results'}
                          </button>
                        </div>
                      </div>
                    ))}
                </div>

                {analysisSessions.length > itemsPerPage && (
                  <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      {language === 'tr'
                        ? `${analysisSessions.length} session'dan ${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, analysisSessions.length)} arası gösteriliyor`
                        : `Showing ${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, analysisSessions.length)} of ${analysisSessions.length} sessions`}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        {language === 'tr' ? 'Önceki' : 'Previous'}
                      </button>
                      <span className="text-sm text-gray-600">
                        {language === 'tr' ? `Sayfa ${currentPage} / ${Math.ceil(analysisSessions.length / itemsPerPage)}` : `Page ${currentPage} of ${Math.ceil(analysisSessions.length / itemsPerPage)}`}
                      </span>
                      <button
                        onClick={() => setCurrentPage((prev) => Math.min(Math.ceil(analysisSessions.length / itemsPerPage), prev + 1))}
                        disabled={currentPage === Math.ceil(analysisSessions.length / itemsPerPage)}
                        className="flex items-center gap-1 px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {language === 'tr' ? 'Sonraki' : 'Next'}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Loading Modal - Polling Tracker */}
      {showLoadingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>

              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                {language === 'tr' ? 'Analiz Yapılıyor' : 'Analysis in Progress'}
              </h3>

              <p className="text-gray-600 mb-6">
                {language === 'tr'
                  ? 'Verileriniz işleniyor, lütfen bekleyin...'
                  : 'Your data is being processed, please wait...'}
              </p>

              <div className="bg-blue-50 rounded-xl p-4 mb-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">
                    {language === 'tr' ? 'Email' : 'Email'}:
                  </span>
                  <span className="font-medium text-gray-900">{pollingEmail}</span>
                </div>
                <div className="flex items-center justify-between text-sm mt-2">
                  <span className="text-gray-600">
                    {language === 'tr' ? 'Kontrol sayısı' : 'Checks'}:
                  </span>
                  <span className="font-medium text-gray-900">{pollingCount}</span>
                </div>
              </div>

              <div className="space-y-2 text-sm text-gray-500">
                <p className="flex items-center justify-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  {language === 'tr' ? 'Workflow tetiklendi' : 'Workflow triggered'}
                </p>
                <p className="flex items-center justify-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  {language === 'tr' ? 'Sonuçlar bekleniyor...' : 'Waiting for results...'}
                </p>
              </div>

              <button
                onClick={() => {
                  stopPolling();
                  setShowLoadingModal(false);
                }}
                className="mt-6 px-6 py-2 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-all"
              >
                {language === 'tr' ? 'İptal' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
