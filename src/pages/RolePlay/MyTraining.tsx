import { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import {
  BookOpen, Loader2, Play, Clock, Calendar, CheckCircle2,
  Video, Music, FileText, Package, AlertCircle, X, Eye,
  RotateCcw, Trophy, Target, Pause, Volume2, ExternalLink,
  Download, FileSpreadsheet
} from 'lucide-react';
import ScormPlayer from '../../components/ScormPlayer';
import { Confetti } from '../../components/Confetti';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

interface AssignedTraining {
  id: string;
  title: string;
  description: string;
  due_date: string | null;
  status: string;
  created_at: string;
  training_video: {
    id: string;
    title: string;
    description: string;
    video_url: string;
    thumbnail_url: string;
    category: string;
    media_type: string;
    duration_seconds: number;
    scorm_status: string;
  } | null;
  progress: {
    id: string;
    watched_seconds: number;
    total_seconds: number;
    progress_percent: number;
    is_completed: boolean;
    last_position_seconds: number;
    watch_sessions_count: number;
    last_watched_at: string | null;
  } | null;
}

function getYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

function getVimeoId(url: string): string | null {
  const m = url.match(/vimeo\.com\/(\d+)/);
  return m ? m[1] : null;
}

function getEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const ytId = getYouTubeId(url);
  if (ytId) return `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`;
  const vimeoId = getVimeoId(url);
  if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}?autoplay=1`;
  return null;
}

function isDirectVideo(url: string | null | undefined): boolean {
  if (!url) return false;
  return /\.(mp4|webm|mov|avi|mkv|ogv)(\?|$)/i.test(url);
}

export default function MyTraining() {
  const { language } = useLanguage();
  const { user, userProfile } = useAuth();
  const tr = language === 'tr';

  const [trainings, setTrainings] = useState<AssignedTraining[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTraining, setActiveTraining] = useState<AssignedTraining | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'in_progress' | 'completed'>('all');

  useEffect(() => {
    if (user?.id && userProfile?.tenant_id) fetchTrainings();
  }, [user?.id, userProfile?.tenant_id]);

  const fetchTrainings = async () => {
    if (!user?.id || !userProfile?.tenant_id) return;
    setLoading(true);
    try {
      const { data: assignments } = await supabase
        .from('training_assignments')
        .select('id, title, description, due_date, status, created_at, training_video_id')
        .eq('assigned_to', user.id)
        .eq('tenant_id', userProfile.tenant_id)
        .order('created_at', { ascending: false });

      if (!assignments || assignments.length === 0) {
        setTrainings([]);
        setLoading(false);
        return;
      }

      const videoIds = [...new Set(assignments.map(a => a.training_video_id))];
      const assignmentIds = assignments.map(a => a.id);

      const [videosRes, progressRes] = await Promise.all([
        supabase.from('training_videos').select('id, title, description, video_url, thumbnail_url, category, media_type, duration_seconds, scorm_status')
          .in('id', videoIds),
        supabase.from('training_progress').select('id, assignment_id, watched_seconds, total_seconds, progress_percent, is_completed, last_position_seconds, watch_sessions_count, last_watched_at')
          .eq('user_id', user.id)
          .in('assignment_id', assignmentIds),
      ]);

      const videoMap = new Map((videosRes.data || []).map(v => [v.id, v]));
      const progressMap = new Map((progressRes.data || []).map(p => [p.assignment_id, p]));

      const enriched: AssignedTraining[] = assignments.map(a => ({
        ...a,
        training_video: videoMap.get(a.training_video_id) || null,
        progress: progressMap.get(a.id) || null,
      }));

      setTrainings(enriched);
    } catch {
      setError(tr ? 'Egitimler yuklenemedi' : 'Failed to load trainings');
    } finally {
      setLoading(false);
    }
  };

  const handleStartTraining = (training: AssignedTraining) => {
    setActiveTraining(training);
  };

  const handleClosePlayer = async () => {
    setActiveTraining(null);
    await fetchTrainings();
  };

  const formatDuration = (sec: number) => {
    if (!sec) return '-';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const getMediaIcon = (type: string) => {
    if (type === 'audio') return Music;
    if (type === 'document') return FileText;
    if (type === 'scorm') return Package;
    return Video;
  };

  const filteredTrainings = trainings.filter(t => {
    if (filter === 'all') return true;
    if (filter === 'completed') return t.progress?.is_completed;
    if (filter === 'in_progress') return t.progress && !t.progress.is_completed && t.progress.watched_seconds > 0;
    if (filter === 'pending') return !t.progress || t.progress.watched_seconds === 0;
    return true;
  });

  const completedCount = trainings.filter(t => t.progress?.is_completed).length;
  const inProgressCount = trainings.filter(t => t.progress && !t.progress.is_completed && t.progress.watched_seconds > 0).length;
  const totalWatched = trainings.reduce((sum, t) => sum + (t.progress?.watched_seconds || 0), 0);

  const getCategoryLabel = (cat: string) => {
    const labels: Record<string, { tr: string; en: string }> = {
      sales: { tr: 'Satis', en: 'Sales' },
      customer_service: { tr: 'Musteri Hizmetleri', en: 'Customer Service' },
      communication: { tr: 'Iletisim', en: 'Communication' },
      negotiation: { tr: 'Muzakere', en: 'Negotiation' },
      leadership: { tr: 'Liderlik', en: 'Leadership' },
      conflict_resolution: { tr: 'Catisma Cozumu', en: 'Conflict Resolution' },
      onboarding: { tr: 'Ise Alistirma', en: 'Onboarding' },
      product_training: { tr: 'Urun Egitimi', en: 'Product Training' },
      other: { tr: 'Diger', en: 'Other' },
    };
    return labels[cat] ? (tr ? labels[cat].tr : labels[cat].en) : cat;
  };

  const getStatusLabel = (t: AssignedTraining) => {
    if (t.progress?.is_completed) return tr ? 'Tamamlandi' : 'Completed';
    if (t.progress && t.progress.watched_seconds > 0) return tr ? 'Devam Ediyor' : 'In Progress';
    return tr ? 'Bekliyor' : 'Pending';
  };

  const exportPDF = async () => {
    const doc = new jsPDF();

    const loadFont = async () => {
      const [{ RobotoRegular }, { RobotoBold }] = await Promise.all([
        import('../../utils/fonts/RobotoRegular'),
        import('../../utils/fonts/RobotoBold'),
      ]);
      doc.addFileToVFS('Roboto-Regular.ttf', RobotoRegular);
      doc.addFileToVFS('Roboto-Bold.ttf', RobotoBold);
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal', 400, 'Identity-H');
      doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold', 700, 'Identity-H');
      doc.setFont('Roboto');
    };
    await loadFont();

    const pageW = doc.internal.pageSize.getWidth();
    let y = 15;

    // Header
    doc.setFillColor(15, 118, 110);
    doc.rect(0, 0, pageW, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont('Roboto', 'bold');
    doc.text(tr ? 'Egitim Ilerleme Raporu' : 'Training Progress Report', 14, 18);
    doc.setFontSize(10);
    doc.setFont('Roboto', 'normal');
    const userName = userProfile?.full_name || user?.email || '';
    const userEmail = userProfile?.email || user?.email || '';
    doc.text(`${tr ? 'Ad Soyad' : 'Name'}: ${userName}`, 14, 26);
    doc.text(`${tr ? 'E-posta' : 'Email'}: ${userEmail}  |  ${tr ? 'Rapor Tarihi' : 'Report Date'}: ${new Date().toLocaleDateString(tr ? 'tr-TR' : 'en-US')}`, 14, 33);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text('ixPlay Academy', pageW - 14, 33, { align: 'right' });

    y = 50;

    // Summary Stats
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.setFont('Roboto', 'bold');
    doc.text(tr ? 'Ozet' : 'Summary', 14, y);
    y += 8;

    const stats = [
      { label: tr ? 'Toplam Egitim' : 'Total Training', value: String(trainings.length) },
      { label: tr ? 'Tamamlanan' : 'Completed', value: String(completedCount) },
      { label: tr ? 'Devam Eden' : 'In Progress', value: String(inProgressCount) },
      { label: tr ? 'Bekleyen' : 'Pending', value: String(trainings.length - completedCount - inProgressCount) },
      { label: tr ? 'Toplam Sure' : 'Total Time', value: formatDuration(totalWatched) },
      { label: tr ? 'Tamamlanma Orani' : 'Completion Rate', value: trainings.length > 0 ? `${Math.round((completedCount / trainings.length) * 100)}%` : '0%' },
    ];

    const colW = (pageW - 28) / 3;
    stats.forEach((s, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = 14 + col * colW;
      const by = y + row * 18;
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(bx, by, colW - 4, 15, 2, 2, 'F');
      doc.setFontSize(8);
      doc.setFont('Roboto', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(s.label, bx + 4, by + 5.5);
      doc.setFontSize(12);
      doc.setFont('Roboto', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(s.value, bx + 4, by + 12);
    });

    y += Math.ceil(stats.length / 3) * 18 + 10;

    // Training Details Table
    doc.setFontSize(12);
    doc.setFont('Roboto', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(tr ? 'Egitim Detaylari' : 'Training Details', 14, y);
    y += 6;

    const tableData = trainings.map(t => {
      const video = t.training_video;
      const prog = t.progress;
      const pct = prog?.progress_percent || 0;
      return [
        t.title,
        getCategoryLabel(video?.category || 'other'),
        video?.media_type === 'audio' ? (tr ? 'Ses' : 'Audio') :
        video?.media_type === 'document' ? (tr ? 'Dokuman' : 'Document') :
        video?.media_type === 'scorm' ? 'SCORM' : 'Video',
        video?.duration_seconds ? formatDuration(video.duration_seconds) : '-',
        `${Math.round(pct)}%`,
        prog?.watched_seconds ? formatDuration(prog.watched_seconds) : '-',
        getStatusLabel(t),
        t.due_date ? new Date(t.due_date).toLocaleDateString(tr ? 'tr-TR' : 'en-US') : '-',
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [[
        tr ? 'Egitim Adi' : 'Training Name',
        tr ? 'Kategori' : 'Category',
        tr ? 'Tur' : 'Type',
        tr ? 'Sure' : 'Duration',
        tr ? 'Ilerleme' : 'Progress',
        tr ? 'Izlenen' : 'Watched',
        tr ? 'Durum' : 'Status',
        tr ? 'Son Tarih' : 'Due Date',
      ]],
      body: tableData,
      theme: 'grid',
      styles: { font: 'Roboto', fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { cellWidth: 40 },
        4: { halign: 'center' },
        5: { halign: 'center' },
        6: { halign: 'center' },
      },
      didParseCell: (data: any) => {
        if (data.section === 'body' && data.column.index === 6) {
          const val = data.cell.raw;
          if (val === (tr ? 'Tamamlandi' : 'Completed')) {
            data.cell.styles.textColor = [5, 150, 105];
            data.cell.styles.fontStyle = 'bold';
          } else if (val === (tr ? 'Devam Ediyor' : 'In Progress')) {
            data.cell.styles.textColor = [217, 119, 6];
            data.cell.styles.fontStyle = 'bold';
          } else {
            data.cell.styles.textColor = [100, 116, 139];
          }
        }
      },
    });

    y = (doc as any).lastAutoTable.finalY + 12;

    // Per-training detail cards
    if (y + 20 > 280) { doc.addPage(); y = 20; }
    doc.setFontSize(12);
    doc.setFont('Roboto', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(tr ? 'Detayli Ilerleme' : 'Detailed Progress', 14, y);
    y += 8;

    trainings.forEach(t => {
      if (y + 30 > 280) { doc.addPage(); y = 20; }
      const prog = t.progress;
      const pct = prog?.progress_percent || 0;
      const video = t.training_video;

      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, y, pageW - 28, 24, 2, 2, 'F');

      doc.setFontSize(9);
      doc.setFont('Roboto', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(t.title, 18, y + 6);

      doc.setFont('Roboto', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      const details = [
        `${tr ? 'Kategori' : 'Category'}: ${getCategoryLabel(video?.category || 'other')}`,
        `${tr ? 'Sure' : 'Duration'}: ${video?.duration_seconds ? formatDuration(video.duration_seconds) : '-'}`,
        `${tr ? 'Izlenen' : 'Watched'}: ${prog?.watched_seconds ? formatDuration(prog.watched_seconds) : '-'}`,
        `${tr ? 'Oturum' : 'Sessions'}: ${prog?.watch_sessions_count || 0}`,
        prog?.last_watched_at ? `${tr ? 'Son Izleme' : 'Last Watched'}: ${new Date(prog.last_watched_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}` : '',
      ].filter(Boolean).join('  |  ');
      doc.text(details, 18, y + 12);

      // Progress bar
      const barX = 18;
      const barY = y + 16;
      const barW = pageW - 60;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(barX, barY, barW, 3, 1.5, 1.5, 'F');
      if (pct > 0) {
        const color: [number, number, number] = prog?.is_completed ? [5, 150, 105] : [20, 184, 166];
        doc.setFillColor(...color);
        doc.roundedRect(barX, barY, Math.max((pct / 100) * barW, 3), 3, 1.5, 1.5, 'F');
      }
      doc.setFontSize(8);
      doc.setFont('Roboto', 'bold');
      doc.setTextColor(prog?.is_completed ? 5 : 20, prog?.is_completed ? 150 : 184, prog?.is_completed ? 105 : 166);
      doc.text(`${Math.round(pct)}%`, barX + barW + 3, barY + 2.5);

      y += 28;
    });

    // Footer
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(7);
      doc.setFont('Roboto', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(`ixPlay Academy - ${tr ? 'Egitim Raporu' : 'Training Report'}`, 14, 290);
      doc.text(`${i}/${pageCount}`, pageW - 14, 290, { align: 'right' });
    }

    doc.save(`ixplay-training-report-${Date.now()}.pdf`);
  };

  const exportExcel = () => {
    const rows = trainings.map(t => {
      const video = t.training_video;
      const prog = t.progress;
      const pct = prog?.progress_percent || 0;
      return {
        [tr ? 'Egitim Adi' : 'Training Name']: t.title,
        [tr ? 'Aciklama' : 'Description']: t.description || '',
        [tr ? 'Kategori' : 'Category']: getCategoryLabel(video?.category || 'other'),
        [tr ? 'Medya Turu' : 'Media Type']: video?.media_type === 'audio' ? (tr ? 'Ses' : 'Audio') :
          video?.media_type === 'document' ? (tr ? 'Dokuman' : 'Document') :
          video?.media_type === 'scorm' ? 'SCORM' : 'Video',
        [tr ? 'Toplam Sure (sn)' : 'Total Duration (sec)']: video?.duration_seconds || 0,
        [tr ? 'Toplam Sure' : 'Total Duration']: video?.duration_seconds ? formatDuration(video.duration_seconds) : '-',
        [tr ? 'Izlenen Sure (sn)' : 'Watched Duration (sec)']: prog?.watched_seconds || 0,
        [tr ? 'Izlenen Sure' : 'Watched Duration']: prog?.watched_seconds ? formatDuration(prog.watched_seconds) : '-',
        [tr ? 'Ilerleme %' : 'Progress %']: Math.round(pct),
        [tr ? 'Durum' : 'Status']: getStatusLabel(t),
        [tr ? 'Oturum Sayisi' : 'Session Count']: prog?.watch_sessions_count || 0,
        [tr ? 'Son Izleme Tarihi' : 'Last Watched']: prog?.last_watched_at ? new Date(prog.last_watched_at).toLocaleString(tr ? 'tr-TR' : 'en-US') : '-',
        [tr ? 'Son Tarih' : 'Due Date']: t.due_date ? new Date(t.due_date).toLocaleDateString(tr ? 'tr-TR' : 'en-US') : '-',
        [tr ? 'Atanma Tarihi' : 'Assigned Date']: new Date(t.created_at).toLocaleDateString(tr ? 'tr-TR' : 'en-US'),
      };
    });

    if (rows.length === 0) return;

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, tr ? 'Egitimlerim' : 'My Training');

    // Summary sheet
    const summaryRows = [
      { [tr ? 'Metrik' : 'Metric']: tr ? 'Ad Soyad' : 'Full Name', [tr ? 'Deger' : 'Value']: userProfile?.full_name || '-' },
      { [tr ? 'Metrik' : 'Metric']: tr ? 'E-posta' : 'Email', [tr ? 'Deger' : 'Value']: userProfile?.email || user?.email || '-' },
      { [tr ? 'Metrik' : 'Metric']: tr ? 'Toplam Egitim' : 'Total Training', [tr ? 'Deger' : 'Value']: trainings.length },
      { [tr ? 'Metrik' : 'Metric']: tr ? 'Tamamlanan' : 'Completed', [tr ? 'Deger' : 'Value']: completedCount },
      { [tr ? 'Metrik' : 'Metric']: tr ? 'Devam Eden' : 'In Progress', [tr ? 'Deger' : 'Value']: inProgressCount },
      { [tr ? 'Metrik' : 'Metric']: tr ? 'Bekleyen' : 'Pending', [tr ? 'Deger' : 'Value']: trainings.length - completedCount - inProgressCount },
      { [tr ? 'Metrik' : 'Metric']: tr ? 'Toplam Izleme Suresi' : 'Total Watch Time', [tr ? 'Deger' : 'Value']: formatDuration(totalWatched) },
      { [tr ? 'Metrik' : 'Metric']: tr ? 'Tamamlanma Orani' : 'Completion Rate', [tr ? 'Deger' : 'Value']: trainings.length > 0 ? `${Math.round((completedCount / trainings.length) * 100)}%` : '0%' },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, tr ? 'Ozet' : 'Summary');

    XLSX.writeFile(wb, `ixplay-training-report-${Date.now()}.xlsx`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
      </div>
    );
  }

  if (activeTraining) {
    return (
      <TrainingPlayer
        training={activeTraining}
        tr={tr}
        userId={user!.id}
        tenantId={userProfile!.tenant_id}
        onClose={handleClosePlayer}
        formatDuration={formatDuration}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Egitimlerim' : 'My Training'}</h1>
          <p className="text-slate-500 mt-1 text-sm">
            {tr ? 'Size atanan egitim iceriklerini goruntuleyin ve tamamlayin' : 'View and complete your assigned training content'}
          </p>
        </div>
        {trainings.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={exportPDF}
              className="flex items-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 rounded-lg text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              onClick={exportExcel}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-lg text-xs font-semibold transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <BookOpen className="w-4 h-4 text-slate-400" />
            <span className="text-[11px] text-slate-500 font-medium">{tr ? 'Toplam' : 'Total'}</span>
          </div>
          <p className="text-2xl font-bold text-slate-900">{trainings.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <Target className="w-4 h-4 text-amber-400" />
            <span className="text-[11px] text-slate-500 font-medium">{tr ? 'Devam Eden' : 'In Progress'}</span>
          </div>
          <p className="text-2xl font-bold text-amber-600">{inProgressCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <Trophy className="w-4 h-4 text-emerald-400" />
            <span className="text-[11px] text-slate-500 font-medium">{tr ? 'Tamamlanan' : 'Completed'}</span>
          </div>
          <p className="text-2xl font-bold text-emerald-600">{completedCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-4 h-4 text-sky-400" />
            <span className="text-[11px] text-slate-500 font-medium">{tr ? 'Toplam Sure' : 'Total Time'}</span>
          </div>
          <p className="text-2xl font-bold text-sky-600">{formatDuration(totalWatched)}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {(['all', 'pending', 'in_progress', 'completed'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
              filter === f ? 'bg-teal-50 border-teal-300 text-teal-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            {f === 'all' ? (tr ? 'Tumu' : 'All') :
             f === 'pending' ? (tr ? 'Bekleyen' : 'Pending') :
             f === 'in_progress' ? (tr ? 'Devam Eden' : 'In Progress') :
             (tr ? 'Tamamlanan' : 'Completed')}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={() => setError('')} className="ml-auto"><X className="w-4 h-4 text-red-400" /></button>
        </div>
      )}

      {filteredTrainings.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-16 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-bold text-slate-700 mb-2">
            {filter === 'all'
              ? (tr ? 'Henuz atanan egitim yok' : 'No training assigned yet')
              : (tr ? 'Bu filtrede egitim bulunamadi' : 'No training found with this filter')}
          </h3>
          <p className="text-sm text-slate-400">
            {tr ? 'Yoneticiniz size egitim icerigi atayabilir' : 'Your admin can assign training content to you'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTrainings.map(t => {
            const video = t.training_video;
            if (!video) return null;
            const Icon = getMediaIcon(video.media_type);
            const prog = t.progress;
            const pct = prog?.progress_percent || 0;
            const isCompleted = prog?.is_completed || false;
            const hasStarted = prog && prog.watched_seconds > 0;
            const isOverdue = t.due_date && new Date(t.due_date) < new Date() && !isCompleted;

            return (
              <div key={t.id} className={`group bg-white rounded-xl border overflow-hidden transition-all hover:shadow-lg ${isOverdue ? 'border-red-200' : isCompleted ? 'border-emerald-200' : 'border-slate-200'}`}>
                <div className="relative aspect-video bg-slate-900">
                  {video.thumbnail_url ? (
                    <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                      <Icon className="w-12 h-12 text-slate-600" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors flex items-center justify-center cursor-pointer" onClick={() => handleStartTraining(t)}>
                    <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                      {isCompleted ? (
                        <RotateCcw className="w-6 h-6 text-emerald-600" />
                      ) : hasStarted ? (
                        <Play className="w-6 h-6 text-teal-600 ml-0.5" />
                      ) : (
                        <Play className="w-6 h-6 text-slate-900 ml-0.5" />
                      )}
                    </div>
                  </div>

                  {isCompleted && (
                    <div className="absolute top-2 right-2 px-2 py-0.5 bg-emerald-500 rounded text-[10px] text-white font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {tr ? 'Tamamlandi' : 'Completed'}
                    </div>
                  )}
                  {isOverdue && !isCompleted && (
                    <div className="absolute top-2 right-2 px-2 py-0.5 bg-red-500 rounded text-[10px] text-white font-bold">
                      {tr ? 'Suresi Gecti' : 'Overdue'}
                    </div>
                  )}

                  <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/30">
                    <div
                      className={`h-full transition-all ${isCompleted ? 'bg-emerald-500' : 'bg-teal-400'}`}
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                </div>

                <div className="p-4">
                  <h4 className="text-sm font-bold text-slate-900 line-clamp-2 mb-1">{t.title}</h4>
                  {t.description && <p className="text-xs text-slate-500 line-clamp-1 mb-2">{t.description}</p>}

                  <div className="flex items-center gap-3 text-[10px] text-slate-400 mb-3">
                    {video.duration_seconds > 0 && (
                      <span className="flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        {formatDuration(video.duration_seconds)}
                      </span>
                    )}
                    {t.due_date && (
                      <span className={`flex items-center gap-0.5 ${isOverdue ? 'text-red-500' : ''}`}>
                        <Calendar className="w-3 h-3" />
                        {new Date(t.due_date).toLocaleDateString(tr ? 'tr-TR' : 'en-US')}
                      </span>
                    )}
                    {prog && prog.watch_sessions_count > 0 && (
                      <span className="flex items-center gap-0.5">
                        <Eye className="w-3 h-3" />
                        {prog.watch_sessions_count}x
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-medium text-slate-500">{tr ? 'Ilerleme' : 'Progress'}</span>
                    <span className="text-[10px] font-bold text-slate-700">{Math.round(pct)}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${isCompleted ? 'bg-emerald-500' : pct > 0 ? 'bg-teal-500' : 'bg-slate-200'}`}
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                  {prog && prog.watched_seconds > 0 && (
                    <p className="text-[9px] text-slate-400 mt-1">
                      {formatDuration(prog.watched_seconds)} / {formatDuration(video.duration_seconds)} {tr ? 'izlendi' : 'watched'}
                    </p>
                  )}

                  <button
                    onClick={() => handleStartTraining(t)}
                    className={`w-full mt-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                      isCompleted
                        ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                        : hasStarted
                        ? 'bg-teal-50 text-teal-600 hover:bg-teal-100'
                        : 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white hover:from-teal-700 hover:to-emerald-700 shadow-sm'
                    }`}
                  >
                    {isCompleted ? (
                      <><RotateCcw className="w-3.5 h-3.5" /> {tr ? 'Tekrar Izle' : 'Watch Again'}</>
                    ) : hasStarted ? (
                      <><Play className="w-3.5 h-3.5" /> {tr ? 'Devam Et' : 'Continue'}</>
                    ) : (
                      <><Play className="w-3.5 h-3.5" /> {tr ? 'Basla' : 'Start'}</>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TrainingPlayer({
  training, tr, userId, tenantId, onClose, formatDuration,
}: {
  training: AssignedTraining;
  tr: boolean;
  userId: string;
  tenantId: string;
  onClose: () => void;
  formatDuration: (sec: number) => string;
}) {
  const video = training.training_video;

  const isScorm = video?.media_type === 'scorm';
  const isAudio = video?.media_type === 'audio';
  const isDocument = video?.media_type === 'document';
  const embedUrl = getEmbedUrl(video?.video_url);
  const directVideo = isDirectVideo(video?.video_url);

  const [watchedSeconds, setWatchedSeconds] = useState(training.progress?.watched_seconds || 0);
  const [lastPosition, setLastPosition] = useState(training.progress?.last_position_seconds || 0);
  const [isCompleted, setIsCompleted] = useState(training.progress?.is_completed || false);
  const [progressId, setProgressId] = useState(training.progress?.id || '');
  const [sessionCount, setSessionCount] = useState(training.progress?.watch_sessions_count || 0);
  const [saving, setSaving] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const watchedRef = useRef(watchedSeconds);
  const positionRef = useRef(lastPosition);

  useEffect(() => {
    watchedRef.current = watchedSeconds;
  }, [watchedSeconds]);

  useEffect(() => {
    positionRef.current = lastPosition;
  }, [lastPosition]);

  const initProgress = useCallback(async () => {
    if (!video) return;
    if (progressId) {
      await supabase.from('training_progress').update({
        watch_sessions_count: sessionCount + 1,
        last_watched_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq('id', progressId);
      setSessionCount(prev => prev + 1);
      return;
    }

    const { data } = await supabase.from('training_progress').insert({
      tenant_id: tenantId,
      assignment_id: training.id,
      user_id: userId,
      training_video_id: video.id,
      total_seconds: video.duration_seconds || 0,
      watch_sessions_count: 1,
    }).select('id').maybeSingle();

    if (data?.id) {
      setProgressId(data.id);
      setSessionCount(1);
    }
  }, [progressId, training.id, userId, tenantId, video?.id, video?.duration_seconds, sessionCount]);

  useEffect(() => {
    initProgress();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startTimer = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setInterval(() => {
      setWatchedSeconds(prev => prev + 1);
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const saveProgress = useCallback(async (force = false) => {
    if (!progressId || saving || !video) return;
    setSaving(true);
    const totalSec = video.duration_seconds > 0 ? video.duration_seconds : 0;
    const pct = totalSec > 0 ? Math.min((watchedRef.current / totalSec) * 100, 100) : 0;
    const completed = (totalSec > 0 && pct >= 95) || isCompleted;

    const updateData: Record<string, unknown> = {
      watched_seconds: watchedRef.current,
      progress_percent: Math.round(pct * 100) / 100,
      last_position_seconds: positionRef.current,
      last_watched_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (completed && !isCompleted) {
      updateData.is_completed = true;
      updateData.completed_at = new Date().toISOString();
      setIsCompleted(true);
      setShowCelebration(true);

      await supabase.from('training_assignments').update({
        status: 'completed',
        updated_at: new Date().toISOString(),
      }).eq('id', training.id);
    } else if (!completed && watchedRef.current > 0) {
      await supabase.from('training_assignments').update({
        status: 'in_progress',
        updated_at: new Date().toISOString(),
      }).eq('id', training.id);
    }

    await supabase.from('training_progress').update(updateData).eq('id', progressId);
    setSaving(false);
  }, [progressId, video?.duration_seconds, isCompleted, training.id, saving]);

  useEffect(() => {
    if (!progressId) return;
    const interval = setInterval(() => saveProgress(), 10000);
    return () => clearInterval(interval);
  }, [progressId, saveProgress]);

  const handleClose = async () => {
    stopTimer();
    await saveProgress(true);
    onClose();
  };

  const handleVideoTimeUpdate = () => {
    const el = videoRef.current || audioRef.current;
    if (el) {
      setLastPosition(Math.floor(el.currentTime));
    }
  };

  const handleVideoPlay = () => startTimer();
  const handleVideoPause = () => {
    stopTimer();
    saveProgress();
  };
  const handleVideoEnded = () => {
    stopTimer();
    setWatchedSeconds(prev => Math.max(prev, video?.duration_seconds || 0));
    saveProgress(true);
  };

  const handleVideoLoaded = () => {
    const el = videoRef.current || audioRef.current;
    if (el && lastPosition > 0) {
      el.currentTime = lastPosition;
    }
  };

  // Focus-based timer for embed/document/scorm content (anti-cheat: pauses when tab is hidden)
  const needsPageTimer = !!embedUrl || isDocument || isScorm;
  useEffect(() => {
    if (!needsPageTimer || isCompleted) return;

    startTimer();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopTimer();
      } else {
        startTimer();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [needsPageTimer, isCompleted, startTimer, stopTimer]);

  // Focus-based anti-cheat for direct video/audio too
  useEffect(() => {
    if (needsPageTimer) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const el = videoRef.current || audioRef.current;
        if (el && !el.paused) {
          el.pause();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [needsPageTimer]);

  if (!video) return null;

  const totalSec = video.duration_seconds > 0 ? video.duration_seconds : 0;
  const currentPct = totalSec > 0 ? Math.min((watchedSeconds / totalSec) * 100, 100) : 0;

  if (isScorm && video.scorm_status === 'ready') {
    return (
      <ScormPlayer
        url={video.video_url}
        title={training.title}
        onClose={handleClose}
        progressInfo={{
          watchedSeconds,
          totalSeconds: video.duration_seconds,
          currentPct,
          isCompleted,
          saving,
          formatDuration,
          tr,
        }}
      />
    );
  }

  return (
    <div className="space-y-4 relative">
      {showCelebration && (
        <>
          <Confetti playSound intensity="high" onComplete={() => setShowCelebration(false)} duration={5000} />
          <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
            <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl px-10 py-8 text-center animate-bounce-in border-2 border-emerald-200">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/30">
                <Trophy className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-1">
                {tr ? 'Tebrikler!' : 'Congratulations!'}
              </h3>
              <p className="text-slate-600 text-sm">
                {tr ? 'Egitimi basariyla tamamladiniz!' : 'Training completed successfully!'}
              </p>
            </div>
          </div>
        </>
      )}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold text-slate-900 truncate">{training.title}</h2>
          <p className="text-xs text-slate-500">{video.title}</p>
        </div>
        <div className="flex items-center gap-3">
          {isCompleted && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 rounded-lg">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-bold text-emerald-700">{tr ? 'Tamamlandi' : 'Completed'}</span>
            </div>
          )}
          <button onClick={handleClose} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-medium text-slate-700 transition-colors">
            {tr ? 'Kapat & Kaydet' : 'Close & Save'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="relative bg-black">
          {embedUrl ? (
            <div className="aspect-video">
              <iframe
                src={embedUrl}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : directVideo ? (
            <div className="aspect-video">
              <video
                ref={videoRef}
                src={video.video_url}
                className="w-full h-full"
                controls
                onTimeUpdate={handleVideoTimeUpdate}
                onPlay={handleVideoPlay}
                onPause={handleVideoPause}
                onEnded={handleVideoEnded}
                onLoadedMetadata={handleVideoLoaded}
              />
            </div>
          ) : isAudio ? (
            <div className="aspect-video flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 p-8">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-500 to-emerald-400 flex items-center justify-center mb-6 animate-pulse">
                <Volume2 className="w-12 h-12 text-white" />
              </div>
              <audio
                ref={audioRef}
                src={video.video_url}
                controls
                className="w-full max-w-md"
                onTimeUpdate={handleVideoTimeUpdate}
                onPlay={handleVideoPlay}
                onPause={handleVideoPause}
                onEnded={handleVideoEnded}
                onLoadedMetadata={handleVideoLoaded}
              />
            </div>
          ) : isDocument ? (
            <div className="aspect-video flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-white p-8">
              <FileText className="w-16 h-16 text-slate-400 mb-4" />
              <p className="text-sm font-medium text-slate-600 mb-4">{video.title}</p>
              <p className="text-xs text-slate-400 mb-4 max-w-xs text-center">
                {tr ? 'Sayfada kaldiginiz sure ilerleme olarak kaydedilir. Sayfa odagi kaybolursa sayac durur.' : 'Time spent on this page counts as progress. Timer pauses when window loses focus.'}
              </p>
              {video.video_url && (
                <a
                  href={video.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-semibold text-sm transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  {tr ? 'Dokumani Yeni Sekmede Ac' : 'Open Document in New Tab'}
                </a>
              )}
            </div>
          ) : (
            <div className="aspect-video flex items-center justify-center bg-slate-900">
              <p className="text-white text-sm">{tr ? 'Bu icerik formati desteklenmiyor' : 'Unsupported content format'}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-500">{tr ? 'Ilerleme' : 'Progress'}</span>
              <span className="text-xs font-bold text-slate-700">{Math.round(currentPct)}%</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDuration(watchedSeconds)} / {formatDuration(video.duration_seconds)}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" />
                {sessionCount} {tr ? 'oturum' : 'sessions'}
              </span>
              {saving && <Loader2 className="w-3 h-3 animate-spin text-teal-500" />}
            </div>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${isCompleted ? 'bg-emerald-500' : 'bg-gradient-to-r from-teal-500 to-emerald-500'}`}
              style={{ width: `${Math.min(currentPct, 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
