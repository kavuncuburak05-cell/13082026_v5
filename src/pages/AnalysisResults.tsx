import { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { CheckCircle, XCircle, TrendingUp, TrendingDown, Minus, ExternalLink, RefreshCw, Calendar, Trash2, Download, FileText, ChevronLeft, ChevronRight, CheckSquare, Square, Tag, UserCheck, UserX, Users, CalendarCheck, BarChart3, Target, Loader2, Phone } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { setupFont } from '../utils/pdfExport';
import { useSearchParams } from 'react-router-dom';

interface AnalysisResult {
  id: string;
  user_id: string | null;
  cv_link: string;
  aranan_pozisyon: string;
  etiket: string;
  puan: number;
  aday_yorumu: string;
  turnover_olasiligi: string;
  cagri_merkezi_deneyimi: string;
  kariyer_onerisi?: string;
  statu: string;
  created_at: string;
  label?: 'mulakat_olumlu' | 'mulakat_olumsuz' | 'onboarding' | 'randevu' | 'arandi' | null;
}

type CandidateLabel = 'mulakat_olumlu' | 'mulakat_olumsuz' | 'onboarding' | 'randevu' | 'arandi' | null;

export default function AnalysisResults() {
  const [results, setResults] = useState<AnalysisResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'Uygun' | 'Uygun Değil'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'kariyer.net' | 'secretcv'>('all');
  const [apiResponse, setApiResponse] = useState<any>(null);
  const [testLoading, setTestLoading] = useState(false);
  const [webhookStatus, setWebhookStatus] = useState<'online' | 'offline' | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteLoading, setBulkDeleteLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { language } = useLanguage();
  const { user, userProfile, hasPermission } = useAuth();
  const canDelete = hasPermission('sanalyzer.analysis_results.delete');
  const canExport = hasPermission('sanalyzer.analysis_results.export');

  const [searchParams, setSearchParams] = useSearchParams();
  const [isPolling, setIsPolling] = useState(false);
  const [pollingComplete, setPollingComplete] = useState(false);
  const pollingIntervalRef = useRef<number | null>(null);
  const lastDataCountRef = useRef<number>(0);
  const lastDataTimeRef = useRef<number>(Date.now());

  const translations = {
    tr: {
      title: 'CV Analiz Sonuçları',
      subtitle: 'Analiz edilen adayların sonuçları',
      loading: 'Yükleniyor...',
      noResults: 'Henüz analiz sonucu yok',
      filters: {
        all: 'Tümü',
        suitable: 'Uygun',
        notSuitable: 'Uygun Değil',
      },
      dateFilters: {
        all: 'Tüm Zamanlar',
        today: 'Bugün',
        week: 'Bu Hafta',
        month: 'Bu Ay',
      },
      platformFilters: {
        all: 'Tüm Platformlar',
        kariyernet: 'Kariyer.net',
        secretcv: 'SecretCV',
      },
      deleteResult: 'Sil',
      deleteConfirm: 'Bu analiz sonucunu silmek istediğinizden emin misiniz?',
      deleted: 'Silindi',
      selectAll: 'Tümünü Seç',
      deselectAll: 'Seçimi Kaldır',
      bulkDelete: 'Seçilenleri Sil',
      bulkDeleteConfirm: 'seçili kaydı silmek istediğinizden emin misiniz?',
      selected: 'Seçili',
      myResults: 'Analiz Sonuçlarım',
      position: 'Pozisyon',
      score: 'Puan',
      status: 'Durum',
      turnover: 'Turnover Olasılığı',
      callCenter: 'Çağrı Merkezi Deneyimi',
      comment: 'Yorum',
      tag: 'Etiket',
      careerSuggestion: 'Kariyer Önerisi',
      viewCV: 'CV Görüntüle',
      date: 'Tarih',
      testApi: 'API Test Et',
      apiTestResults: 'API Test Sonuçları',
      exportExcel: 'Excel Olarak İndir',
      exportPdf: 'PDF İndir',
      labels: {
        title: 'Etiket',
        mulakatOlumlu: 'Mülakat Olumlu',
        mulakatOlumsuz: 'Mülakat Olumsuz',
        onboarding: 'Onboarding',
        randevu: 'Randevu',
        arandi: 'Arandı',
        clear: 'Etiketi Temizle',
      },
      exporting: 'İndiriliyor...',
      webhookOnline: 'Webhook Aktif',
      webhookOffline: 'Webhook Çevrimdışı',
      testing: 'Test ediliyor...',
    },
    en: {
      title: 'CV Analysis Results',
      subtitle: 'Results of candidates analyzed by Flowise',
      loading: 'Loading...',
      noResults: 'No analysis results yet',
      filters: {
        all: 'All',
        suitable: 'Suitable',
        notSuitable: 'Not Suitable',
      },
      dateFilters: {
        all: 'All Time',
        today: 'Today',
        week: 'This Week',
        month: 'This Month',
      },
      platformFilters: {
        all: 'All Platforms',
        kariyernet: 'Kariyer.net',
        secretcv: 'SecretCV',
      },
      deleteResult: 'Delete',
      deleteConfirm: 'Are you sure you want to delete this analysis result?',
      deleted: 'Deleted',
      selectAll: 'Select All',
      deselectAll: 'Deselect All',
      bulkDelete: 'Delete Selected',
      bulkDeleteConfirm: 'selected records?',
      selected: 'Selected',
      myResults: 'My Analysis Results',
      position: 'Position',
      score: 'Score',
      status: 'Status',
      turnover: 'Turnover Probability',
      callCenter: 'Call Center Experience',
      comment: 'Comment',
      tag: 'Tag',
      careerSuggestion: 'Career Suggestion',
      viewCV: 'View CV',
      date: 'Date',
      testApi: 'Test API',
      apiTestResults: 'API Test Results',
      exportExcel: 'Export to Excel',
      exportPdf: 'Export PDF',
      labels: {
        title: 'Label',
        mulakatOlumlu: 'Positive Interview',
        mulakatOlumsuz: 'Negative Interview',
        onboarding: 'Onboarding',
        randevu: 'Appointment',
        arandi: 'Called',
        clear: 'Clear Label',
      },
      exporting: 'Exporting...',
      webhookOnline: 'Webhook Online',
      webhookOffline: 'Webhook Offline',
      testing: 'Testing...',
    },
  };

  const t = translations[language];

  useEffect(() => {
    if (userProfile) {
      fetchResults();

      // URL'den polling parametrelerini kontrol et
      const shouldStartPolling = searchParams.get('polling') === 'true';
      const pollingEmail = searchParams.get('email');

      if (shouldStartPolling && pollingEmail) {
        console.log('🔄 Starting polling for email:', pollingEmail);
        setIsPolling(true);
        startPolling(pollingEmail);

        // URL'den parametreleri temizle
        setSearchParams({});
      }
    }
  }, [userProfile]);

  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    const subscription = supabase
      .channel('analysis_results_channel')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'candidate_analysis_results',
        },
        (payload) => {
          console.log('Realtime event received:', payload);
          const newResult = payload.new as AnalysisResult;
          const userEmailTrimmed = newResult.user_email?.trim();
          console.log('Checking result:', {
            userId: newResult.user_id,
            userEmail: userEmailTrimmed,
            currentUserId: user.id,
            currentUserEmail: user.email,
            isAdmin: userProfile?.role === 'admin'
          });
          if (
            userProfile?.role === 'admin' ||
            newResult.user_id === user.id ||
            userEmailTrimmed === user.email
          ) {
            console.log('✅ Adding result to list');
            setResults((prev) => [newResult, ...prev]);
          } else {
            console.log('❌ Result filtered out');
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [user, userProfile]);

  const checkForNewResults = async (email: string) => {
    try {
      let query = supabase
        .from('candidate_analysis_results')
        .select('*', { count: 'exact', head: true })
        .eq('user_email', email);

      if (userProfile?.tenant_id) {
        query = query.eq('tenant_id', userProfile.tenant_id);
      }

      const { count, error } = await query;

      if (error) {
        console.error('Error checking results:', error);
        return { hasNewData: false, currentCount: lastDataCountRef.current };
      }

      const currentCount = count || 0;
      const hasNewData = currentCount > lastDataCountRef.current;

      console.log(`Polling check - Email: ${email}, Last: ${lastDataCountRef.current}, Current: ${currentCount}, New data: ${hasNewData}`);

      if (hasNewData) {
        lastDataCountRef.current = currentCount;
        lastDataTimeRef.current = Date.now();
        console.log(`✅ New data detected! Refreshing results...`);
        fetchResults();
      }

      return { hasNewData, currentCount };
    } catch (err) {
      console.error('Exception in checkForNewResults:', err);
      return { hasNewData: false, currentCount: lastDataCountRef.current };
    }
  };

  const startPolling = async (email: string) => {
    try {
      let initialQuery = supabase
        .from('candidate_analysis_results')
        .select('*', { count: 'exact', head: true })
        .eq('user_email', email);

      if (userProfile?.tenant_id) {
        initialQuery = initialQuery.eq('tenant_id', userProfile.tenant_id);
      }

      const { count: initialCount, error } = await initialQuery;

      if (error) {
        console.error('Error getting initial count:', error);
      }

      lastDataCountRef.current = initialCount || 0;
      lastDataTimeRef.current = Date.now();

      console.log(`Starting polling - Email: ${email}, Initial count: ${initialCount}`);

      const checkAndUpdate = async () => {
        await checkForNewResults(email);

        const timeSinceLastData = Date.now() - lastDataTimeRef.current;
        const oneMinuteInMs = 60 * 1000;

        console.log(`⏱️ Time since last data: ${Math.round(timeSinceLastData / 1000)}s / 60s`);

        if (timeSinceLastData >= oneMinuteInMs && lastDataCountRef.current > (initialCount || 0)) {
          console.log('✅ No new data for 1 minute and at least one result exists. Process completed!');
          stopPolling();
          setIsPolling(false);
          setPollingComplete(true);

          setTimeout(() => {
            setPollingComplete(false);
          }, 5000);
          return true;
        }
        return false;
      };

      const interval = window.setInterval(checkAndUpdate, 3000);
      pollingIntervalRef.current = interval;
    } catch (err) {
      console.error('Exception in startPolling:', err);
    }
  };

  const stopPolling = () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  };

  const fetchResults = async () => {
    setLoading(true);

    if (!user?.email) {
      setLoading(false);
      return;
    }

    const pageSize = 1000;
    const isAdmin = userProfile?.role === 'admin' || userProfile?.role === 'superadmin';

    const buildQuery = (page: number) => {
      let query = supabase
        .from('candidate_analysis_results')
        .select('*')
        .order('created_at', { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (isAdmin) {
        query = query.eq('tenant_id', userProfile!.tenant_id);
      } else {
        query = query.eq('user_email', user.email!.toLowerCase());
      }
      return query;
    };

    // Load first page and show immediately
    const { data: firstPage, error } = await buildQuery(0);

    if (error) {
      console.error('Error fetching results:', error);
      setLoading(false);
      return;
    }

    const initialData = firstPage || [];
    setResults(initialData);
    setLoading(false);

    // Load remaining pages in background
    if (initialData.length === pageSize) {
      let page = 1;
      let allData = [...initialData];
      let hasMore = true;

      while (hasMore) {
        const { data } = await buildQuery(page);
        if (data && data.length > 0) {
          allData = [...allData, ...data];
          if (data.length < pageSize) {
            hasMore = false;
          } else {
            page++;
          }
        } else {
          hasMore = false;
        }
      }

      if (allData.length > initialData.length) {
        setResults(allData);
      }
    }
  };

  const updateLabel = async (id: string, label: CandidateLabel) => {
    if (!user?.email) return;

    // Build query with security checks
    let query = supabase
      .from('candidate_analysis_results')
      .update({ label })
      .eq('id', id);

    // Non-admin users can only update their own records
    if (userProfile?.role !== 'admin' && userProfile?.role !== 'superadmin') {
      query = query.eq('user_email', user.email.toLowerCase());
    } else {
      // Admins can only update records in their tenant
      query = query.eq('tenant_id', userProfile.tenant_id);
    }

    const { error } = await query;

    if (error) {
      console.error('Error updating label:', error);
      alert(language === 'tr' ? 'Etiket güncellenemedi.' : 'Failed to update label.');
    } else {
      setResults(prev =>
        prev.map(r => (r.id === id ? { ...r, label } : r))
      );
    }
  };

  const deleteResult = async (id: string) => {
    if (!window.confirm(t.deleteConfirm)) return;
    if (!user?.email) return;

    setDeleteLoading(id);

    // Build query with security checks
    let query = supabase
      .from('candidate_analysis_results')
      .delete()
      .eq('id', id);

    // Non-admin users can only delete their own records
    if (userProfile?.role !== 'admin' && userProfile?.role !== 'superadmin') {
      query = query.eq('user_email', user.email.toLowerCase());
    } else {
      // Admins can only delete records in their tenant
      query = query.eq('tenant_id', userProfile.tenant_id);
    }

    const { error } = await query;

    if (error) {
      console.error('Error deleting result:', error);
      alert('Silme işlemi başarısız oldu.');
    } else {
      setResults(prev => prev.filter(r => r.id !== id));
      setSelectedIds(prev => prev.filter(selectedId => selectedId !== id));
    }
    setDeleteLoading(null);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === currentResults.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(currentResults.map(r => r.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id)
        ? prev.filter(selectedId => selectedId !== id)
        : [...prev, id]
    );
  };

  const bulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!user?.email) return;

    const confirmMessage = `${selectedIds.length} ${t.bulkDeleteConfirm}`;
    if (!window.confirm(confirmMessage)) return;

    setBulkDeleteLoading(true);

    // Build query with security checks
    let query = supabase
      .from('candidate_analysis_results')
      .delete()
      .in('id', selectedIds);

    // Non-admin users can only delete their own records
    if (userProfile?.role !== 'admin' && userProfile?.role !== 'superadmin') {
      query = query.eq('user_email', user.email.toLowerCase());
    } else {
      // Admins can only delete records in their tenant
      query = query.eq('tenant_id', userProfile.tenant_id);
    }

    const { error } = await query;

    if (error) {
      console.error('Error bulk deleting:', error);
      alert('Toplu silme işlemi başarısız oldu.');
    } else {
      setResults(prev => prev.filter(r => !selectedIds.includes(r.id)));
      setSelectedIds([]);
    }
    setBulkDeleteLoading(false);
  };

  const filterByDate = useCallback((result: AnalysisResult) => {
    if (dateFilter === 'all') return true;

    const resultDate = new Date(result.created_at);
    const now = new Date();

    if (dateFilter === 'today') {
      return resultDate.toDateString() === now.toDateString();
    } else if (dateFilter === 'week') {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return resultDate >= weekAgo;
    } else if (dateFilter === 'month') {
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return resultDate >= monthAgo;
    }
    return true;
  }, [dateFilter]);

  const getLabelText = (label: CandidateLabel): string => {
    if (!label) return '-';
    const config = getLabelConfig(label);
    return config ? config.text : '-';
  };

  const exportToExcel = async () => {
    const XLSX = await import('xlsx');
    const data = filteredResults.map((result) => ({
      'CV Link': result.cv_link || '-',
      [t.position]: result.aranan_pozisyon,
      [t.score]: result.puan,
      [t.status]: result.statu,
      [t.turnover]: result.turnover_olasiligi,
      [t.callCenter]: result.cagri_merkezi_deneyimi || '-',
      [t.tag]: result.etiket,
      [t.labels.title]: getLabelText(result.label),
      [t.comment]: result.aday_yorumu,
      [t.careerSuggestion]: result.kariyer_onerisi || '-',
      [t.date]: new Date(result.created_at).toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);

    const columnWidths = [
      { wch: 60 },
      { wch: 25 },
      { wch: 8 },
      { wch: 15 },
      { wch: 18 },
      { wch: 20 },
      { wch: 18 },
      { wch: 20 },
      { wch: 50 },
      { wch: 50 },
      { wch: 20 }
    ];
    worksheet['!cols'] = columnWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, language === 'tr' ? 'Analiz Sonuçları' : 'Analysis Results');

    XLSX.writeFile(workbook, `analiz-sonuclari-${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportToPdf = async () => {
    const { default: jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');
    const doc = new jsPDF();
    await setupFont(doc);

    doc.setFontSize(18);
    doc.text(language === 'tr' ? 'CV Analiz Raporu' : 'CV Analysis Report', 14, 20);
    doc.setFontSize(11);
    doc.text(`${language === 'tr' ? 'Rapor Tarihi' : 'Report Date'}: ${new Date().toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US')}`, 14, 28);
    doc.text(`${language === 'tr' ? 'Toplam Kay\u0131t' : 'Total Records'}: ${filteredResults.length}`, 14, 34);

    const tableData = filteredResults.map((result) => [
      result.aranan_pozisyon,
      `${result.puan}/10`,
      result.statu,
      result.turnover_olasiligi,
      result.cagri_merkezi_deneyimi || '-',
      result.etiket,
      getLabelText(result.label),
      result.aday_yorumu.substring(0, 80) + (result.aday_yorumu.length > 80 ? '...' : ''),
      new Date(result.created_at).toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US')
    ]);

    autoTable(doc, {
      startY: 40,
      head: [[
        t.position,
        t.score,
        t.status,
        t.turnover,
        t.callCenter,
        t.tag,
        t.labels.title,
        t.comment,
        t.date
      ]],
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 7,
        cellPadding: 2,
        font: 'Roboto',
      },
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: 255,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 12 },
        2: { cellWidth: 18 },
        3: { cellWidth: 18 },
        4: { cellWidth: 18 },
        5: { cellWidth: 18 },
        6: { cellWidth: 18 },
        7: { cellWidth: 35 },
        8: { cellWidth: 20 },
      },
    });

    doc.save(`analiz-raporu-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const getLabelConfig = (label: CandidateLabel) => {
    switch (label) {
      case 'mulakat_olumlu':
        return {
          text: t.labels.mulakatOlumlu,
          icon: UserCheck,
          bgColor: 'bg-green-100',
          textColor: 'text-green-700',
          borderColor: 'border-green-300',
        };
      case 'mulakat_olumsuz':
        return {
          text: t.labels.mulakatOlumsuz,
          icon: UserX,
          bgColor: 'bg-red-100',
          textColor: 'text-red-700',
          borderColor: 'border-red-300',
        };
      case 'onboarding':
        return {
          text: t.labels.onboarding,
          icon: Users,
          bgColor: 'bg-blue-100',
          textColor: 'text-blue-700',
          borderColor: 'border-blue-300',
        };
      case 'randevu':
        return {
          text: t.labels.randevu,
          icon: CalendarCheck,
          bgColor: 'bg-purple-100',
          textColor: 'text-purple-700',
          borderColor: 'border-purple-300',
        };
      case 'arandi':
        return {
          text: t.labels.arandi,
          icon: Phone,
          bgColor: 'bg-amber-100',
          textColor: 'text-amber-700',
          borderColor: 'border-amber-300',
        };
      default:
        return null;
    }
  };

  const testFlowiseApi = async () => {
    setTestLoading(true);
    setWebhookStatus(null);
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/test-flowise`;
      const payload = { question: "CV analiz test isteği" };

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        setWebhookStatus('offline');
        throw new Error(`API responded with ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      setApiResponse(data);
      setWebhookStatus('online');
    } catch (err: any) {
      console.error('API Test Error:', err);
      setApiResponse({ error: err.message });
      setWebhookStatus('offline');
    }
    setTestLoading(false);
  };

  const getCVPlatform = useCallback((cvLink: string): 'kariyer.net' | 'secretcv' | 'other' => {
    if (cvLink.toLowerCase().includes('kariyer.net')) return 'kariyer.net';
    if (cvLink.toLowerCase().includes('secretcv')) return 'secretcv';
    return 'other';
  }, []);

  const filteredResults = useMemo(() => results
    .filter((result) => {
      if (filter === 'all') return true;
      return result.statu === filter;
    })
    .filter(filterByDate)
    .filter((result) => {
      if (platformFilter === 'all') return true;
      return getCVPlatform(result.cv_link) === platformFilter;
    }), [results, filter, dateFilter, platformFilter, getCVPlatform]);

  const { kariyernetCount, secretcvCount } = useMemo(() => ({
    kariyernetCount: results.filter((r) => getCVPlatform(r.cv_link) === 'kariyer.net' && filterByDate(r)).length,
    secretcvCount: results.filter((r) => getCVPlatform(r.cv_link) === 'secretcv' && filterByDate(r)).length,
  }), [results, dateFilter, getCVPlatform]);

  const totalPages = Math.ceil(filteredResults.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentResults = filteredResults.slice(startIndex, endIndex);

  const goToPage = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      goToPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      goToPage(currentPage + 1);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds([]);
  }, [filter, dateFilter, platformFilter]);

  const getScoreColor = (score: number) => {
    if (score >= 7) return 'text-green-600 bg-green-50';
    if (score >= 4) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getTurnoverIcon = (turnover: string) => {
    if (turnover === 'Düşük') return <TrendingDown className="w-5 h-5 text-green-600" />;
    if (turnover === 'Yüksek') return <TrendingUp className="w-5 h-5 text-red-600" />;
    return <Minus className="w-5 h-5 text-yellow-600" />;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center h-64">
            <div className="text-xl text-gray-600">{t.loading}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Polling Banner */}
      {isPolling && (
        <div className="bg-blue-50 border-l-4 border-blue-500 px-6 py-4 mb-4">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
            <div>
              <p className="text-blue-900 font-semibold">
                {language === 'tr' ? 'Analiz Devam Ediyor...' : 'Analysis in Progress...'}
              </p>
              <p className="text-blue-700 text-sm">
                {language === 'tr'
                  ? 'Yeni CV sonuçları geldikçe bu sayfada otomatik olarak görünecektir.'
                  : 'New CV results will appear automatically on this page as they arrive.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {pollingComplete && (
        <div className="bg-green-50 border-l-4 border-green-500 px-6 py-4 mb-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <div>
              <p className="text-green-900 font-semibold">
                {language === 'tr' ? 'Analiz Tamamlandı!' : 'Analysis Complete!'}
              </p>
              <p className="text-green-700 text-sm">
                {language === 'tr'
                  ? 'Tüm CV\'ler başarıyla analiz edildi.'
                  : 'All CVs have been successfully analyzed.'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="w-full px-4">
        <div className="flex flex-col lg:flex-row gap-4 max-w-[1600px] mx-auto">
          {/* Left Sidebar - Filters */}
          <div className="lg:w-72 w-full flex-shrink-0 space-y-3">
            {/* Date Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
              <div className="flex items-center gap-2 mb-2.5">
                <Calendar className="w-4 h-4 text-slate-600" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  {language === 'tr' ? 'Tarih Aralığı' : 'Date Range'}
                </h3>
              </div>
              <div className="space-y-1.5">
                <button
                  onClick={() => setDateFilter('all')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm text-left ${
                    dateFilter === 'all'
                      ? 'bg-slate-700 text-white shadow-md hover:bg-slate-800'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {t.dateFilters.all}
                </button>
                <button
                  onClick={() => setDateFilter('today')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm text-left ${
                    dateFilter === 'today'
                      ? 'bg-slate-700 text-white shadow-md hover:bg-slate-800'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {t.dateFilters.today}
                </button>
                <button
                  onClick={() => setDateFilter('week')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm text-left ${
                    dateFilter === 'week'
                      ? 'bg-slate-700 text-white shadow-md hover:bg-slate-800'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {t.dateFilters.week}
                </button>
                <button
                  onClick={() => setDateFilter('month')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm text-left ${
                    dateFilter === 'month'
                      ? 'bg-slate-700 text-white shadow-md hover:bg-slate-800'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {t.dateFilters.month}
                </button>
              </div>
            </div>

            {/* Platform Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
              <div className="flex items-center gap-2 mb-2.5">
                <BarChart3 className="w-4 h-4 text-cyan-600" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  {language === 'tr' ? 'Platform' : 'Platform'}
                </h3>
              </div>
              <div className="space-y-1.5">
                <button
                  onClick={() => setPlatformFilter('all')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm ${
                    platformFilter === 'all'
                      ? 'bg-cyan-600 text-white shadow-md hover:bg-cyan-700'
                      : 'bg-cyan-50 text-cyan-700 hover:bg-cyan-100 border border-cyan-200'
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span>{t.platformFilters.all}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      platformFilter === 'all' ? 'bg-cyan-500' : 'bg-cyan-200 text-cyan-800'
                    }`}>
                      {results.filter(filterByDate).length}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => setPlatformFilter('kariyer.net')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm ${
                    platformFilter === 'kariyer.net'
                      ? 'bg-orange-600 text-white shadow-md hover:bg-orange-700'
                      : 'bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200'
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span>{t.platformFilters.kariyernet}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      platformFilter === 'kariyer.net' ? 'bg-orange-500' : 'bg-orange-200 text-orange-800'
                    }`}>
                      {kariyernetCount}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => setPlatformFilter('secretcv')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm ${
                    platformFilter === 'secretcv'
                      ? 'bg-purple-600 text-white shadow-md hover:bg-purple-700'
                      : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span>{t.platformFilters.secretcv}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      platformFilter === 'secretcv' ? 'bg-purple-500' : 'bg-purple-200 text-purple-800'
                    }`}>
                      {secretcvCount}
                    </span>
                  </span>
                </button>
              </div>
            </div>

            {/* Status Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
              <div className="flex items-center gap-2 mb-2.5">
                <Target className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                  {language === 'tr' ? 'Durum' : 'Status'}
                </h3>
              </div>
              <div className="space-y-1.5">
                <button
                  onClick={() => setFilter('all')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm ${
                    filter === 'all'
                      ? 'bg-blue-600 text-white shadow-md hover:bg-blue-700'
                      : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span>{t.filters.all}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      filter === 'all' ? 'bg-blue-500' : 'bg-blue-200 text-blue-800'
                    }`}>
                      {results.filter(filterByDate).filter((r) => platformFilter === 'all' || getCVPlatform(r.cv_link) === platformFilter).length}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => setFilter('Uygun')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm ${
                    filter === 'Uygun'
                      ? 'bg-green-600 text-white shadow-md hover:bg-green-700'
                      : 'bg-green-50 text-green-700 hover:bg-green-100 border border-green-200'
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span>{t.filters.suitable}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      filter === 'Uygun' ? 'bg-green-500' : 'bg-green-200 text-green-800'
                    }`}>
                      {results.filter((r) => r.statu === 'Uygun' && filterByDate(r) && (platformFilter === 'all' || getCVPlatform(r.cv_link) === platformFilter)).length}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => setFilter('Uygun Değil')}
                  className={`w-full px-3 py-2 rounded-md font-medium transition-all text-sm ${
                    filter === 'Uygun Değil'
                      ? 'bg-red-600 text-white shadow-md hover:bg-red-700'
                      : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span>{t.filters.notSuitable}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      filter === 'Uygun Değil' ? 'bg-red-500' : 'bg-red-200 text-red-800'
                    }`}>
                      {results.filter((r) => r.statu === 'Uygun Değil' && filterByDate(r) && (platformFilter === 'all' || getCVPlatform(r.cv_link) === platformFilter)).length}
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Content Area */}
          <div className="flex-1 min-w-0">
            {/* Action Buttons */}
            <div className="mb-4 flex flex-wrap gap-2 items-center justify-between">
              <div className="flex flex-wrap gap-2 items-center">
              {selectedIds.length > 0 && canDelete && (
                <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg">
                  <span className="text-sm font-semibold text-blue-900">
                    {selectedIds.length} {t.selected}
                  </span>
                  <button
                    onClick={bulkDelete}
                    disabled={bulkDeleteLoading}
                    className="px-3 py-1.5 rounded-lg font-medium transition-all bg-red-600 text-white hover:bg-red-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 text-sm"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {bulkDeleteLoading ? '...' : t.bulkDelete}
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              {canExport && (
                <>
                  <button
                    onClick={exportToExcel}
                    disabled={filteredResults.length === 0}
                    className="px-3 py-1.5 rounded-md font-medium transition-all bg-green-600 text-white hover:bg-green-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.exportExcel}
                  </button>
                  <button
                    onClick={exportToPdf}
                    disabled={filteredResults.length === 0}
                    className="px-3 py-1.5 rounded-md font-medium transition-all bg-red-600 text-white hover:bg-red-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 text-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {t.exportPdf}
                  </button>
                </>
              )}
              <button
                onClick={fetchResults}
                disabled={loading}
                className="px-3 py-1.5 rounded-md font-medium transition-all bg-blue-600 text-white hover:bg-blue-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                {loading ? (language === 'tr' ? 'Yenileniyor...' : 'Refreshing...') : (language === 'tr' ? 'Yenile' : 'Refresh')}
              </button>
              <button
                onClick={testFlowiseApi}
                disabled={testLoading}
                className="px-3 py-1.5 rounded-md font-medium transition-all bg-cyan-600 text-white hover:bg-cyan-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testLoading ? 'animate-spin' : ''}`} />
                {testLoading ? (language === 'tr' ? 'Test ediliyor...' : 'Testing...') : t.testApi}
              </button>
            </div>
            </div>

            {webhookStatus && (
              <div className={`mb-6 rounded-xl shadow-sm border p-6 ${
                webhookStatus === 'online'
                  ? 'bg-green-50 border-green-200'
                  : 'bg-red-50 border-red-200'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${
                    webhookStatus === 'online' ? 'bg-green-500' : 'bg-red-500'
                  } animate-pulse`}></div>
                  <h3 className={`text-lg font-bold ${
                    webhookStatus === 'online' ? 'text-green-900' : 'text-red-900'
                  }`}>
                    {webhookStatus === 'online' ? t.webhookOnline : t.webhookOffline}
                  </h3>
                </div>
              </div>
            )}

            {apiResponse && (
              <div className="mb-6 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h3 className="text-lg font-bold text-slate-900 mb-3">{t.apiTestResults}</h3>
                <pre className="bg-gray-50 p-4 rounded-lg overflow-x-auto text-sm text-gray-800 whitespace-pre-wrap break-words border border-gray-200">
                  {JSON.stringify(apiResponse, null, 2)}
                </pre>
              </div>
            )}

            {filteredResults.length === 0 ? (
              <div className="bg-white rounded-xl shadow-md border border-gray-200 p-12 text-center">
                <p className="text-xl text-gray-600">{t.noResults}</p>
              </div>
            ) : (
              <>
                {currentResults.length > 0 && (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-3">
                    <button
                      onClick={toggleSelectAll}
                      className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors text-sm"
                    >
                      {selectedIds.length === currentResults.length ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                      {selectedIds.length === currentResults.length ? t.deselectAll : t.selectAll}
                    </button>
                  </div>
                )}
                <div className="grid gap-4">
                  {currentResults.map((result) => (
                    <div
                      key={result.id}
                      className={`bg-white rounded-lg shadow-md hover:shadow-lg transition-all border-2 ${
                        selectedIds.includes(result.id) ? 'border-blue-500 bg-blue-50/30' : 'border-gray-200'
                      }`}
                    >
                      <div className="flex gap-3">
                        {/* Main Content Area */}
                        <div className="flex-1 p-4">
                          <div className="flex items-start justify-between mb-3 flex-wrap gap-3">
                            <button
                              onClick={() => toggleSelect(result.id)}
                              className="flex-shrink-0 mt-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                            >
                              {selectedIds.includes(result.id) ? (
                                <CheckSquare className="w-5 h-5 text-blue-600" />
                              ) : (
                                <Square className="w-5 h-5 text-gray-400 hover:text-gray-600" />
                              )}
                            </button>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                <h3 className="text-lg font-bold text-slate-900">
                                  {result.aranan_pozisyon}
                                </h3>
                                {result.statu === 'Uygun' ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    {t.filters.suitable}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-semibold">
                                    <XCircle className="w-3.5 h-3.5" />
                                    {t.filters.notSuitable}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-500">
                                {new Date(result.created_at).toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className={`px-4 py-2 rounded-lg font-bold text-xl ${getScoreColor(result.puan)} border-2 ${
                                result.puan >= 7 ? 'border-green-200' : result.puan >= 4 ? 'border-yellow-200' : 'border-red-200'
                              }`}>
                                {result.puan}/10
                              </div>
                              <div className="flex flex-col gap-1.5">
                                <a
                                  href={result.cv_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors shadow-sm text-xs font-medium"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  {t.viewCV}
                                </a>
                                {(() => {
                                  const platform = getCVPlatform(result.cv_link);
                                  if (platform === 'kariyer.net') {
                                    return (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded text-center">
                                        Kariyer.net
                                      </span>
                                    );
                                  } else if (platform === 'secretcv') {
                                    return (
                                      <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded text-center">
                                        SecretCV
                                      </span>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                              {canDelete && (
                                <button
                                  onClick={() => deleteResult(result.id)}
                                  disabled={deleteLoading === result.id}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50 text-xs font-medium"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  {deleteLoading === result.id ? '...' : t.deleteResult}
                                </button>
                              )}
                            </div>
                    </div>

                          {result.etiket && (
                            <div className="mb-3 p-2 bg-amber-50 border-l-4 border-amber-400 rounded">
                              <p className="text-xs font-semibold text-amber-900">{result.etiket}</p>
                            </div>
                          )}

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3 p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-gray-700 text-xs">{t.turnover}:</span>
                              <div className="flex items-center gap-1">
                                {getTurnoverIcon(result.turnover_olasiligi)}
                                <span className="font-medium text-gray-900 text-xs">{result.turnover_olasiligi}</span>
                              </div>
                            </div>
                            {result.cagri_merkezi_deneyimi && (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-gray-700 text-xs">{t.callCenter}:</span>
                                <span className="font-medium text-gray-900 text-xs">{result.cagri_merkezi_deneyimi}</span>
                              </div>
                            )}
                          </div>

                          <div className="border-t border-gray-200 pt-3">
                            <h4 className="font-semibold text-gray-900 mb-2 text-sm">{t.comment}</h4>
                            <p className="text-gray-700 leading-relaxed text-xs">{result.aday_yorumu}</p>
                          </div>

                          {result.kariyer_onerisi && (
                            <div className="border-t border-gray-200 pt-3 mt-3">
                              <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2 text-sm">
                                <span className="text-purple-600">💼</span>
                                {t.careerSuggestion}
                              </h4>
                              <p className="text-gray-700 leading-relaxed bg-purple-50 p-3 rounded-lg border border-purple-200 text-xs">
                                {result.kariyer_onerisi}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Label Sidebar */}
                        <div className="w-60 bg-gradient-to-b from-slate-50 to-gray-50 border-l border-gray-200 p-4 flex flex-col">
                          <div className="flex items-center gap-2 mb-3">
                            <Tag className="w-4 h-4 text-gray-600" />
                            <h4 className="font-semibold text-gray-900 text-sm">{t.labels.title}</h4>
                          </div>

                          {/* Current Label Display */}
                          {result.label && (
                            <div className="mb-3">
                              {(() => {
                                const config = getLabelConfig(result.label);
                                if (!config) return null;
                                const Icon = config.icon;
                                return (
                                  <div className={`flex items-center gap-1.5 px-2 py-1.5 ${config.bgColor} ${config.textColor} border ${config.borderColor} rounded-md font-medium`}>
                                    <Icon className="w-3.5 h-3.5" />
                                    <span className="text-xs">{config.text}</span>
                                  </div>
                                );
                              })()}
                            </div>
                          )}

                          {/* Label Buttons */}
                          <div className="flex flex-col gap-1.5">
                            <button
                              onClick={() => updateLabel(result.id, 'mulakat_olumlu')}
                              className={`px-2 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 text-xs ${
                                result.label === 'mulakat_olumlu'
                                  ? 'bg-green-600 text-white shadow-md'
                                  : 'bg-white text-gray-700 hover:bg-green-50 border border-gray-300 hover:border-green-300'
                              }`}
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              {t.labels.mulakatOlumlu}
                            </button>
                            <button
                              onClick={() => updateLabel(result.id, 'mulakat_olumsuz')}
                              className={`px-2 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 text-xs ${
                                result.label === 'mulakat_olumsuz'
                                  ? 'bg-red-600 text-white shadow-md'
                                  : 'bg-white text-gray-700 hover:bg-red-50 border border-gray-300 hover:border-red-300'
                              }`}
                            >
                              <UserX className="w-3.5 h-3.5" />
                              {t.labels.mulakatOlumsuz}
                            </button>
                            <button
                              onClick={() => updateLabel(result.id, 'onboarding')}
                              className={`px-2 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 text-xs ${
                                result.label === 'onboarding'
                                  ? 'bg-blue-600 text-white shadow-md'
                                  : 'bg-white text-gray-700 hover:bg-blue-50 border border-gray-300 hover:border-blue-300'
                              }`}
                            >
                              <Users className="w-3.5 h-3.5" />
                              {t.labels.onboarding}
                            </button>
                            <button
                              onClick={() => updateLabel(result.id, 'randevu')}
                              className={`px-2 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 text-xs ${
                                result.label === 'randevu'
                                  ? 'bg-purple-600 text-white shadow-md'
                                  : 'bg-white text-gray-700 hover:bg-purple-50 border border-gray-300 hover:border-purple-300'
                              }`}
                            >
                              <CalendarCheck className="w-3.5 h-3.5" />
                              {t.labels.randevu}
                            </button>
                            <button
                              onClick={() => updateLabel(result.id, 'arandi')}
                              className={`px-2 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 text-xs ${
                                result.label === 'arandi'
                                  ? 'bg-amber-600 text-white shadow-md'
                                  : 'bg-white text-gray-700 hover:bg-amber-50 border border-gray-300 hover:border-amber-300'
                              }`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                              {t.labels.arandi}
                            </button>
                            {result.label && (
                              <button
                                onClick={() => updateLabel(result.id, null)}
                                className="px-2 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 text-xs bg-white text-gray-700 hover:bg-gray-100 border border-gray-300 mt-1.5"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                {t.labels.clear}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
            </div>

                {totalPages > 1 && (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mt-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-gray-700">
                        {language === 'tr'
                          ? `${startIndex + 1}-${Math.min(endIndex, filteredResults.length)} / ${filteredResults.length} kayıt gösteriliyor`
                          : `Showing ${startIndex + 1}-${Math.min(endIndex, filteredResults.length)} of ${filteredResults.length} records`}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={goToPreviousPage}
                          disabled={currentPage === 1}
                          className="p-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          title={language === 'tr' ? 'Önceki sayfa' : 'Previous page'}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        <div className="flex items-center gap-1">
                          {(() => {
                            const pages = [];
                            const showPages = [];

                            // Always show first page
                            showPages.push(1);

                            // Show pages around current page
                            for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
                              showPages.push(i);
                            }

                            // Always show last page if more than 1 page
                            if (totalPages > 1) {
                              showPages.push(totalPages);
                            }

                            // Remove duplicates and sort
                            const uniquePages = [...new Set(showPages)].sort((a, b) => a - b);

                            // Build buttons with ellipsis
                            uniquePages.forEach((page, index) => {
                              // Add ellipsis if there's a gap
                              if (index > 0 && page - uniquePages[index - 1] > 1) {
                                pages.push(
                                  <span key={`ellipsis-${page}`} className="px-1.5 text-gray-500 text-xs">
                                    ...
                                  </span>
                                );
                              }

                              pages.push(
                                <button
                                  key={page}
                                  onClick={() => goToPage(page)}
                                  className={`px-2.5 py-1 rounded-md transition-colors text-xs ${
                                    currentPage === page
                                      ? 'bg-blue-600 text-white font-semibold'
                                      : 'bg-white border border-gray-300 hover:bg-gray-50 text-gray-700'
                                  }`}
                                >
                                  {page}
                                </button>
                              );
                            });

                            return pages;
                          })()}
                        </div>

                        <button
                          onClick={goToNextPage}
                          disabled={currentPage === totalPages}
                          className="p-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          title={language === 'tr' ? 'Sonraki sayfa' : 'Next page'}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
            )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
