import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Clock, ArrowLeft, Loader2, CheckCircle, XCircle, Database, Calendar, FileText, TrendingUp, AlertCircle, Download, Trash2, BarChart3, Layers, FileCheck, Sparkles, ChevronDown, ChevronUp, Filter, Eye, FileJson, FileSpreadsheet, Package } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { setupFont } from '../../utils/pdfExport';

interface Session {
  id: string;
  session_id: string;
  keyword: string;
  status: string;
  current_state: any;
  pending_input: any;
  stage_1_result: any;
  stage_2_result: any;
  stage_1_completed_at: string | null;
  stage_2_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export function SataMinerResults() {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [knowledgeDocs, setKnowledgeDocs] = useState<{ id: string; document_name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'completed' | 'waiting_input' | 'failed'>('all');
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'detail'>('list');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<'stage1' | 'stage2' | 'both'>('both');
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState<string | null>(null);
  const [bulkExporting, setBulkExporting] = useState(false);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sessionsRes, kbRes] = await Promise.all([
        supabase
          .from('sata_miner_sessions')
          .select('*')
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false }),
        userProfile?.tenant_id
          ? supabase
              .from('agent_knowledge_base')
              .select('id, document_name')
              .eq('tenant_id', userProfile.tenant_id)
          : Promise.resolve({ data: null }),
      ]);

      if (sessionsRes.data) setSessions(sessionsRes.data);
      if (kbRes.data) setKnowledgeDocs(kbRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
    }
    setLoading(false);
  };

  const filteredSessions = sessions.filter(session => {
    if (filter === 'all') return true;
    return session.status === filter;
  });

  const handleDelete = async (sessionId: string) => {
    if (!confirm('Bu raporu silmek istediğinizden emin misiniz?')) {
      return;
    }

    setDeletingId(sessionId);
    try {
      const { error } = await supabase
        .from('sata_miner_sessions')
        .delete()
        .eq('id', sessionId);

      if (error) throw error;

      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (selectedSession?.id === sessionId) {
        setSelectedSession(null);
        setViewMode('list');
      }
    } catch (error) {
      console.error('Error deleting session:', error);
      alert('Silme işlemi başarısız oldu. Lütfen tekrar deneyin.');
    } finally {
      setDeletingId(null);
    }
  };

  const exportToPDF = async (session: Session) => {
    try {
      const doc = new jsPDF();
      await setupFont(doc);

      doc.setFont('Roboto', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(30, 58, 138);
      doc.text('SATA MINER - ANAL\u0130Z RAPORU', 105, 20, { align: 'center' });

      doc.setDrawColor(59, 130, 246);
      doc.setLineWidth(0.5);
      doc.line(20, 25, 190, 25);

      doc.setFont('Roboto', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85);
      doc.text(`Anahtar Kelime: ${session.keyword}`, 20, 38);
      doc.text(`Tarih: ${new Date(session.created_at).toLocaleString('tr-TR')}`, 20, 45);
      doc.text(`Durum: ${getStatusLabel(session.status)}`, 20, 52);

      let yPos = 65;

      if (session.stage_1_result) {
        const stage1Content = extractContent(session.stage_1_result);
        if (stage1Content) {
          doc.setFillColor(239, 246, 255);
          doc.roundedRect(15, yPos - 5, 180, 10, 2, 2, 'F');

          doc.setFontSize(16);
          doc.setFont('Roboto', 'bold');
          doc.setTextColor(30, 58, 138);
          doc.text('A\u015eAMA 1: BA\u015eLIK VE PLAN', 20, yPos + 2);
          yPos += 15;

          doc.setFontSize(10);
          doc.setFont('Roboto', 'normal');
          doc.setTextColor(51, 65, 85);

          const cleanContent = stage1Content.raw || stage1Content;
          const lines = doc.splitTextToSize(cleanContent, 170);
          lines.forEach((line: string) => {
            if (yPos > 270) {
              doc.addPage();
              yPos = 25;
            }
            doc.text(line, 20, yPos);
            yPos += 5.5;
          });

          yPos += 8;
        }
      }

      if (session.stage_2_result) {
        const stage2Content = extractContent(session.stage_2_result);
        if (stage2Content) {
          if (yPos > 245) {
            doc.addPage();
            yPos = 25;
          }

          doc.setFillColor(239, 246, 255);
          doc.roundedRect(15, yPos - 5, 180, 10, 2, 2, 'F');

          doc.setFontSize(16);
          doc.setFont('Roboto', 'bold');
          doc.setTextColor(30, 58, 138);
          doc.text('A\u015eAMA 2: BLOG \u0130\u00c7ER\u0130K', 20, yPos + 2);
          yPos += 15;

          doc.setFontSize(10);
          doc.setFont('Roboto', 'normal');
          doc.setTextColor(51, 65, 85);

          const cleanContent = stage2Content.raw || stage2Content;
          const lines = doc.splitTextToSize(cleanContent, 170);
          lines.forEach((line: string) => {
            if (yPos > 270) {
              doc.addPage();
              yPos = 25;
            }
            doc.text(line, 20, yPos);
            yPos += 5.5;
          });
        }
      }

      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setDrawColor(226, 232, 240);
        doc.line(20, 285, 190, 285);
        doc.text(`Sayfa ${i} / ${pageCount} - SATA Miner Raporu`, 105, 290, { align: 'center' });
      }

      const safeKeyword = session.keyword.replace(/[^a-zA-Z0-9]/g, '-').substring(0, 30);
      const fileName = `sata-miner-${safeKeyword}-${new Date().getTime()}.pdf`;
      doc.save(fileName);
    } catch (error) {
      console.error('PDF export error:', error);
      alert('PDF olu\u015fturulurken bir hata olu\u015ftu.');
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      active: 'Aktif',
      waiting_input: 'Onay Bekliyor',
      completed: 'Tamamlandi',
      failed: 'Basarisiz',
      terminated: 'Sonlandirildi'
    };
    return labels[status] || status;
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      active: { bg: 'bg-blue-100', text: 'text-blue-700', icon: Loader2, label: 'Aktif', ring: 'ring-blue-300' },
      waiting_input: { bg: 'bg-amber-100', text: 'text-amber-700', icon: Clock, label: 'Onay Bekliyor', ring: 'ring-amber-300' },
      completed: { bg: 'bg-emerald-100', text: 'text-emerald-700', icon: CheckCircle, label: 'Tamamlandı', ring: 'ring-emerald-300' },
      failed: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle, label: 'Başarısız', ring: 'ring-red-300' },
      terminated: { bg: 'bg-slate-100', text: 'text-slate-700', icon: XCircle, label: 'Sonlandırıldı', ring: 'ring-slate-300' }
    };

    const badge = badges[status as keyof typeof badges] || badges.completed;
    const Icon = badge.icon;

    return (
      <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${badge.bg} ${badge.text} ring-2 ${badge.ring}`}>
        <Icon className={`w-4 h-4 ${status === 'active' ? 'animate-spin' : ''}`} />
        {badge.label}
      </span>
    );
  };

  const parseResponse = (data: any) => {
    if (!data) return null;

    if (typeof data === 'string') {
      try {
        const parsed = JSON.parse(data);
        return parsed;
      } catch {
        return { text: data };
      }
    }

    return data;
  };

  const extractMetrics = (session: Session) => {
    const stage1Content = extractContent(session.stage_1_result);
    const stage2Content = extractContent(session.stage_2_result);

    const metrics = {
      completionRate: 0,
      stage1Words: 0,
      stage2Words: 0,
      totalWords: 0,
      stage1Sections: 0,
      stage2Sections: 0,
      totalSections: 0,
      processingTime: 0,
      revisionCount: 0,
      keyInsights: [] as string[]
    };

    if (stage1Content) {
      metrics.stage1Words = stage1Content.raw.split(/\s+/).filter((w: string) => w.length > 0).length;
      metrics.stage1Sections = stage1Content.sections.length;
      metrics.completionRate += 50;

      const extractInsights = (content: any) => {
        const insights: string[] = [];

        content.sections.forEach((section: any) => {
          const sectionContent = section.content || '';

          const sentences = sectionContent
            .split(/[.!?]+/)
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 30);

          const recommendationPatterns = [
            /^(öneri|tavsiye|önerilen|tavsiye edilen)[:]/i,
            /^(\d+[\).\-])\s*(öneri|tavsiye|öner|yapılmalı|kullanılmalı)/i,
            /(yapılmalı|kullanılmalı|odaklanmalı|hedeflenmeli|geliştirilmeli|optimize edilmeli)/i,
            /(önemli|kritik|dikkat|not|vurgu)[:]/i,
            /^(✓|•|\*|\-)\s*[A-ZÇĞIÖŞÜ]/,
            /(blog yazısı|içerik|makale|kampanya)\s+(öner|tavsiye|içer|eklen)/i
          ];

          sentences.forEach((sentence: string) => {
            const isRecommendation = recommendationPatterns.some(pattern => pattern.test(sentence));

            if (isRecommendation && insights.length < 5) {
              let cleanSentence = sentence
                .replace(/^[•\-\*✓]+\s*/, '')
                .replace(/^\d+[\).\-]\s*/, '')
                .replace(/^(öneri|tavsiye|önemli|not|dikkat)[:]\s*/i, '')
                .trim();

              if (cleanSentence.length > 20 && cleanSentence.length < 300) {
                const words = cleanSentence.split(/\s+/);
                if (words.length >= 5 && words.length <= 50) {
                  const isDuplicate = insights.some(existing =>
                    existing.toLowerCase().includes(cleanSentence.toLowerCase().substring(0, 30)) ||
                    cleanSentence.toLowerCase().includes(existing.toLowerCase().substring(0, 30))
                  );

                  if (!isDuplicate) {
                    insights.push(cleanSentence);
                  }
                }
              }
            }
          });
        });

        return insights;
      };

      const stage1Insights = extractInsights(stage1Content);
      metrics.keyInsights.push(...stage1Insights);
    }

    if (stage2Content) {
      metrics.stage2Words = stage2Content.raw.split(/\s+/).filter((w: string) => w.length > 0).length;
      metrics.stage2Sections = stage2Content.sections.length;
      metrics.completionRate += 50;

      const extractInsights = (content: any) => {
        const insights: string[] = [];

        content.sections.forEach((section: any) => {
          const sectionContent = section.content || '';

          const sentences = sectionContent
            .split(/[.!?]+/)
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 30);

          const recommendationPatterns = [
            /^(öneri|tavsiye|önerilen|tavsiye edilen)[:]/i,
            /^(\d+[\).\-])\s*(öneri|tavsiye|öner|yapılmalı|kullanılmalı)/i,
            /(yapılmalı|kullanılmalı|odaklanmalı|hedeflenmeli|geliştirilmeli|optimize edilmeli)/i,
            /(önemli|kritik|dikkat|not|vurgu)[:]/i,
            /^(✓|•|\*|\-)\s*[A-ZÇĞIÖŞÜ]/,
            /(blog yazısı|içerik|makale|kampanya)\s+(öner|tavsiye|içer|eklen)/i
          ];

          sentences.forEach((sentence: string) => {
            const isRecommendation = recommendationPatterns.some(pattern => pattern.test(sentence));

            if (isRecommendation && insights.length < 5) {
              let cleanSentence = sentence
                .replace(/^[•\-\*✓]+\s*/, '')
                .replace(/^\d+[\).\-]\s*/, '')
                .replace(/^(öneri|tavsiye|önemli|not|dikkat)[:]\s*/i, '')
                .trim();

              if (cleanSentence.length > 20 && cleanSentence.length < 300) {
                const words = cleanSentence.split(/\s+/);
                if (words.length >= 5 && words.length <= 50) {
                  const isDuplicate = insights.some(existing =>
                    existing.toLowerCase().includes(cleanSentence.toLowerCase().substring(0, 30)) ||
                    cleanSentence.toLowerCase().includes(existing.toLowerCase().substring(0, 30))
                  );

                  if (!isDuplicate) {
                    insights.push(cleanSentence);
                  }
                }
              }
            }
          });
        });

        return insights;
      };

      if (metrics.keyInsights.length < 5) {
        const stage2Insights = extractInsights(stage2Content);
        stage2Insights.forEach(insight => {
          if (metrics.keyInsights.length < 5) {
            const isDuplicate = metrics.keyInsights.some(existing =>
              existing.toLowerCase().includes(insight.toLowerCase().substring(0, 30)) ||
              insight.toLowerCase().includes(existing.toLowerCase().substring(0, 30))
            );

            if (!isDuplicate) {
              metrics.keyInsights.push(insight);
            }
          }
        });
      }
    }

    metrics.totalWords = metrics.stage1Words + metrics.stage2Words;
    metrics.totalSections = metrics.stage1Sections + metrics.stage2Sections;

    if (session.created_at && session.updated_at) {
      const start = new Date(session.created_at).getTime();
      const end = new Date(session.updated_at).getTime();
      metrics.processingTime = Math.round((end - start) / 1000 / 60);
    }

    return metrics;
  };

  const extractDetailedStats = (session: Session) => {
    const stage1Content = extractContent(session.stage_1_result);
    const stage2Content = extractContent(session.stage_2_result);

    const stats = {
      stage1: {
        totalWords: 0,
        totalChars: 0,
        totalSentences: 0,
        totalParagraphs: 0,
        avgWordsPerSentence: 0,
        avgCharsPerWord: 0,
        longestSection: { title: '', words: 0 },
        shortestSection: { title: '', words: 0 },
        sectionDetails: [] as any[]
      },
      stage2: {
        totalWords: 0,
        totalChars: 0,
        totalSentences: 0,
        totalParagraphs: 0,
        avgWordsPerSentence: 0,
        avgCharsPerWord: 0,
        longestSection: { title: '', words: 0 },
        shortestSection: { title: '', words: 0 },
        sectionDetails: [] as any[]
      },
      overall: {
        readingTime: 0,
        complexity: 'Orta',
        density: 0
      }
    };

    const analyzeStage = (content: any) => {
      if (!content) return null;

      const words = content.raw.split(/\s+/).filter((w: string) => w.length > 0);
      const sentences = content.raw.split(/[.!?]+/).filter((s: string) => s.trim().length > 0);
      const paragraphs = content.raw.split(/\n\n+/).filter((p: string) => p.trim().length > 0);
      const chars = content.raw.replace(/\s/g, '').length;

      const sectionDetails = content.sections.map((section: any) => {
        const sectionWords = (section.content || '').split(/\s+/).filter((w: string) => w.length > 0);
        const sectionSentences = (section.content || '').split(/[.!?]+/).filter((s: string) => s.trim().length > 0);
        return {
          title: section.title || 'Başlıksız',
          words: sectionWords.length,
          sentences: sectionSentences.length,
          chars: (section.content || '').length
        };
      });

      sectionDetails.sort((a, b) => b.words - a.words);

      return {
        totalWords: words.length,
        totalChars: chars,
        totalSentences: sentences.length,
        totalParagraphs: paragraphs.length,
        avgWordsPerSentence: sentences.length > 0 ? Math.round(words.length / sentences.length) : 0,
        avgCharsPerWord: words.length > 0 ? Math.round(chars / words.length) : 0,
        longestSection: sectionDetails[0] || { title: '-', words: 0 },
        shortestSection: sectionDetails[sectionDetails.length - 1] || { title: '-', words: 0 },
        sectionDetails
      };
    };

    if (stage1Content) {
      const analyzed = analyzeStage(stage1Content);
      if (analyzed) stats.stage1 = analyzed;
    }

    if (stage2Content) {
      const analyzed = analyzeStage(stage2Content);
      if (analyzed) stats.stage2 = analyzed;
    }

    const totalWords = stats.stage1.totalWords + stats.stage2.totalWords;
    stats.overall.readingTime = Math.ceil(totalWords / 200);

    const avgWordLength = (stats.stage1.avgCharsPerWord + stats.stage2.avgCharsPerWord) / 2;
    const avgSentenceLength = (stats.stage1.avgWordsPerSentence + stats.stage2.avgWordsPerSentence) / 2;

    if (avgWordLength > 6 || avgSentenceLength > 20) {
      stats.overall.complexity = 'Yüksek';
    } else if (avgWordLength < 5 && avgSentenceLength < 15) {
      stats.overall.complexity = 'Düşük';
    }

    stats.overall.density = totalWords > 0 ? Math.round((stats.stage1.totalWords + stats.stage2.totalWords) / (stats.stage1.totalParagraphs + stats.stage2.totalParagraphs)) : 0;

    return stats;
  };

  const extractContent = (data: any) => {
    const parsed = parseResponse(data);
    if (!parsed) return null;

    let content = parsed.text || parsed.content || parsed.response || parsed.output;

    if (!content && typeof parsed === 'string') {
      content = parsed;
    }

    if (!content && typeof parsed === 'object') {
      const possibleKeys = Object.keys(parsed).filter(key =>
        typeof parsed[key] === 'string' && parsed[key].length > 50
      );
      if (possibleKeys.length > 0) {
        content = parsed[possibleKeys[0]];
      }
    }

    if (content && typeof content === 'string') {
      const sections: { title?: string; content: string }[] = [];
      const lines = content.split('\n').filter(line => line.trim());

      let currentSection: { title?: string; content: string } | null = null;

      lines.forEach(line => {
        const trimmed = line.trim();

        if (trimmed.match(/^#{1,6}\s+/)) {
          if (currentSection && currentSection.content.trim()) {
            sections.push(currentSection);
          }
          currentSection = {
            title: trimmed.replace(/^#+\s*/, ''),
            content: ''
          };
        } else if (trimmed.match(/^\*\*[^*]+\*\*$/)) {
          if (currentSection && currentSection.content.trim()) {
            sections.push(currentSection);
          }
          currentSection = {
            title: trimmed.replace(/\*\*/g, ''),
            content: ''
          };
        } else if (trimmed) {
          if (currentSection) {
            currentSection.content += (currentSection.content ? '\n' : '') + trimmed;
          } else {
            if (sections.length === 0) {
              sections.push({ content: trimmed });
            } else {
              sections[sections.length - 1].content += '\n' + trimmed;
            }
          }
        }
      });

      if (currentSection && (currentSection.title || currentSection.content.trim())) {
        sections.push(currentSection);
      }

      return { sections: sections.filter(s => s.content.trim() || s.title), raw: content };
    }

    return null;
  };

  const StatsModal = () => {
    if (!showStatsModal || !selectedSession) return null;

    const detailedStats = extractDetailedStats(selectedSession);

    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 text-white p-8 rounded-t-3xl z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl">
                  <TrendingUp className="w-8 h-8" />
                </div>
                <div>
                  <h2 className="text-3xl font-bold">Detaylı İçerik Analizi</h2>
                  <p className="text-blue-100 mt-1">{selectedSession.keyword}</p>
                </div>
              </div>
              <button
                onClick={() => setShowStatsModal(false)}
                className="p-2 hover:bg-white/20 rounded-xl transition-colors"
              >
                <XCircle className="w-8 h-8" />
              </button>
            </div>
          </div>

          <div className="p-8 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200">
                <div className="flex items-center gap-3 mb-3">
                  <Clock className="w-6 h-6 text-blue-600" />
                  <h3 className="text-lg font-bold text-slate-900">Okuma Süresi</h3>
                </div>
                <p className="text-4xl font-bold text-blue-600">{detailedStats.overall.readingTime}</p>
                <p className="text-sm text-slate-600 mt-1">dakika (200 kelime/dk)</p>
              </div>

              <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-2xl p-6 border border-amber-200">
                <div className="flex items-center gap-3 mb-3">
                  <AlertCircle className="w-6 h-6 text-amber-600" />
                  <h3 className="text-lg font-bold text-slate-900">Karmaşıklık</h3>
                </div>
                <p className="text-4xl font-bold text-amber-600">{detailedStats.overall.complexity}</p>
                <p className="text-sm text-slate-600 mt-1">Okunabilirlik seviyesi</p>
              </div>

              <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-2xl p-6 border border-emerald-200">
                <div className="flex items-center gap-3 mb-3">
                  <Database className="w-6 h-6 text-emerald-600" />
                  <h3 className="text-lg font-bold text-slate-900">Yoğunluk</h3>
                </div>
                <p className="text-4xl font-bold text-emerald-600">{detailedStats.overall.density}</p>
                <p className="text-sm text-slate-600 mt-1">kelime/paragraf</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-2xl p-6 border border-emerald-200">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-emerald-600 rounded-xl">
                    <Database className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">Stage 1 - Araştırma</h3>
                    <p className="text-sm text-slate-600">Detaylı metrikler</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Kelime</p>
                      <p className="text-2xl font-bold text-emerald-600">{detailedStats.stage1.totalWords.toLocaleString()}</p>
                    </div>
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Cümle</p>
                      <p className="text-2xl font-bold text-emerald-600">{detailedStats.stage1.totalSentences}</p>
                    </div>
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Paragraf</p>
                      <p className="text-2xl font-bold text-emerald-600">{detailedStats.stage1.totalParagraphs}</p>
                    </div>
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Karakter</p>
                      <p className="text-2xl font-bold text-emerald-600">{detailedStats.stage1.totalChars.toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Ortalama Kelime/Cümle</span>
                      <span className="font-bold text-slate-900">{detailedStats.stage1.avgWordsPerSentence}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Ortalama Karakter/Kelime</span>
                      <span className="font-bold text-slate-900">{detailedStats.stage1.avgCharsPerWord}</span>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-4">
                    <p className="text-xs text-slate-500 mb-2">En Uzun Bölüm</p>
                    <p className="text-sm font-semibold text-slate-900 mb-1">{detailedStats.stage1.longestSection.title}</p>
                    <p className="text-lg font-bold text-emerald-600">{detailedStats.stage1.longestSection.words} kelime</p>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-blue-600 rounded-xl">
                    <FileText className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">Stage 2 - Blog İçeriği</h3>
                    <p className="text-sm text-slate-600">Detaylı metrikler</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Kelime</p>
                      <p className="text-2xl font-bold text-blue-600">{detailedStats.stage2.totalWords.toLocaleString()}</p>
                    </div>
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Cümle</p>
                      <p className="text-2xl font-bold text-blue-600">{detailedStats.stage2.totalSentences}</p>
                    </div>
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Paragraf</p>
                      <p className="text-2xl font-bold text-blue-600">{detailedStats.stage2.totalParagraphs}</p>
                    </div>
                    <div className="bg-white rounded-xl p-4">
                      <p className="text-xs text-slate-500 mb-1">Karakter</p>
                      <p className="text-2xl font-bold text-blue-600">{detailedStats.stage2.totalChars.toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Ortalama Kelime/Cümle</span>
                      <span className="font-bold text-slate-900">{detailedStats.stage2.avgWordsPerSentence}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Ortalama Karakter/Kelime</span>
                      <span className="font-bold text-slate-900">{detailedStats.stage2.avgCharsPerWord}</span>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-4">
                    <p className="text-xs text-slate-500 mb-2">En Uzun Bölüm</p>
                    <p className="text-sm font-semibold text-slate-900 mb-1">{detailedStats.stage2.longestSection.title}</p>
                    <p className="text-lg font-bold text-blue-600">{detailedStats.stage2.longestSection.words} kelime</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200">
              <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-3">
                <Layers className="w-6 h-6 text-slate-700" />
                Bölüm Bazlı Analiz - Stage 1
              </h3>
              <div className="space-y-3">
                {detailedStats.stage1.sectionDetails.map((section, idx) => (
                  <div key={idx} className="bg-white rounded-xl p-4 flex items-center justify-between hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-white flex items-center justify-center font-bold text-sm">
                        {idx + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{section.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Kelime</p>
                        <p className="font-bold text-emerald-600">{section.words}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Cümle</p>
                        <p className="font-bold text-emerald-600">{section.sentences}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200">
              <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-3">
                <Layers className="w-6 h-6 text-slate-700" />
                Bölüm Bazlı Analiz - Stage 2
              </h3>
              <div className="space-y-3">
                {detailedStats.stage2.sectionDetails.map((section, idx) => (
                  <div key={idx} className="bg-white rounded-xl p-4 flex items-center justify-between hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center font-bold text-sm">
                        {idx + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{section.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Kelime</p>
                        <p className="font-bold text-blue-600">{section.words}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Cümle</p>
                        <p className="font-bold text-blue-600">{section.sentences}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const downloadAsText = (content: string, keyword: string, suffix: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sata-miner-${keyword.replace(/\s+/g, '-')}-${suffix}-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadFullReport = (session: Session) => {
    const stage1Content = extractContent(session.stage_1_result);
    const stage2Content = extractContent(session.stage_2_result);

    let fullReport = `SATA MINER - DETAYLI RAPOR\n`;
    fullReport += `${'='.repeat(80)}\n\n`;
    fullReport += `Anahtar Kelime: ${session.keyword}\n`;
    fullReport += `Rapor Tarihi: ${new Date(session.created_at).toLocaleString('tr-TR')}\n`;
    fullReport += `Durum: ${session.status}\n`;
    fullReport += `${'='.repeat(80)}\n\n`;

    if (stage1Content) {
      fullReport += `\n${'='.repeat(80)}\n`;
      fullReport += `STAGE 1: ARAŞTIRMA VE ANALİZ RAPORU\n`;
      fullReport += `${'='.repeat(80)}\n`;
      fullReport += `Tamamlanma: ${session.stage_1_completed_at ? new Date(session.stage_1_completed_at).toLocaleString('tr-TR') : 'N/A'}\n\n`;
      fullReport += stage1Content.raw + '\n\n';
    }

    if (stage2Content) {
      fullReport += `\n${'='.repeat(80)}\n`;
      fullReport += `STAGE 2: BLOG BAŞLIK VE TASLAK ÖNERİLERİ\n`;
      fullReport += `${'='.repeat(80)}\n`;
      fullReport += `Tamamlanma: ${session.stage_2_completed_at ? new Date(session.stage_2_completed_at).toLocaleString('tr-TR') : 'N/A'}\n\n`;
      fullReport += stage2Content.raw + '\n\n';
    }

    fullReport += `\n${'='.repeat(80)}\n`;
    fullReport += `Rapor Sonu\n`;
    fullReport += `${'='.repeat(80)}\n`;

    downloadAsText(fullReport, session.keyword, 'tam-rapor');
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const extractMatchedKnowledgeBase = (stage1Content: { sections: { title?: string; content: string }[]; raw: string } | null, stage2Content: { sections: { title?: string; content: string }[]; raw: string } | null): string => {
    const matched: string[] = [];
    const fullText = ((stage1Content?.raw || '') + ' ' + (stage2Content?.raw || '')).toLowerCase();

    knowledgeDocs.forEach((doc) => {
      const name = doc.document_name.replace(/\.[^/.]+$/, '');
      const nameWords = name.toLowerCase().split(/[\s_\-]+/).filter(w => w.length > 2);
      const nameMatch = nameWords.length > 0 && nameWords.some(word => fullText.includes(word));
      if (nameMatch && !matched.includes(doc.document_name)) {
        matched.push(doc.document_name);
      }
    });

    const kbKeywords = [
      /kaynak/i, /referans/i, /veri\s*kaynak/i, /kaynakça/i, /bibliyograf/i,
      /doküman/i, /belge/i, /rapor\s*kaynak/i, /araştırma\s*kaynak/i,
      /bilgi\s*bank/i, /veri\s*taban/i, /arşiv/i
    ];

    const allSections = [
      ...(stage1Content?.sections || []),
      ...(stage2Content?.sections || [])
    ];

    allSections.forEach((section) => {
      const title = section.title || '';
      const sectionText = title + ' ' + (section.content || '');
      if (kbKeywords.some(kw => kw.test(sectionText)) && title) {
        const entry = title;
        if (!matched.includes(entry)) {
          matched.push(entry);
        }
      }
    });

    return matched.slice(0, 10).join(' | ');
  };

  const extractMatchedCampaigns = (content: { sections: { title?: string; content: string }[]; raw: string } | null): string => {
    if (!content?.sections?.length) return '';
    const campaignKeywords = [
      /kampanya/i, /blog\s*(yazısı|içeri[gğ]i|taslağı|planı)?/i, /içerik\s*(plan|stratej|öner)/i,
      /makale/i, /reklam/i, /pazarlama/i, /sosyal\s*medya/i, /e-?mail\s*(kampanya|pazarlama)/i,
      /SEO/i, /SEM/i, /dijital\s*(pazarlama|strateji)/i, /hedef\s*kitle/i
    ];
    const matches: string[] = [];
    content.sections.forEach((section) => {
      const text = (section.title || '') + ' ' + (section.content || '');
      const isMatch = campaignKeywords.some(kw => kw.test(text));
      if (isMatch) {
        const label = section.title || section.content.substring(0, 80).replace(/\n/g, ' ').trim();
        if (label && !matches.includes(label)) {
          matches.push(label);
        }
      }
    });
    return matches.slice(0, 10).join(' | ');
  };

  const extractRootCause = (session: Session, stage1Content: { sections: { title?: string; content: string }[]; raw: string } | null, stage2Content: { sections: { title?: string; content: string }[]; raw: string } | null): string => {
    const rootCauseKeywords = [
      /kök\s*neden/i, /temel\s*(sorun|neden|problem)/i, /ana\s*(sorun|neden|problem)/i,
      /risk/i, /zayıf/i, /tehdit/i, /problem/i, /eksik/i, /açık/i,
      /SWOT/i, /boşluk/i, /engel/i, /darbo[gğ]az/i, /kısıt/i
    ];
    const findings: string[] = [];

    const allSections = [
      ...(stage1Content?.sections || []),
      ...(stage2Content?.sections || [])
    ];

    allSections.forEach((section) => {
      const title = section.title || '';
      const sectionText = title + ' ' + (section.content || '');
      const isRootCause = rootCauseKeywords.some(kw => kw.test(sectionText));
      if (isRootCause && title) {
        const summary = title + (section.content ? ': ' + section.content.split('\n')[0].substring(0, 120).trim() : '');
        if (!findings.some(f => f.includes(title))) {
          findings.push(summary);
        }
      }
    });

    if (findings.length === 0) {
      const raw = (stage1Content?.raw || '') + ' ' + (stage2Content?.raw || '');
      const sentences = raw.split(/[.!?\n]+/).map(s => s.trim()).filter(s => s.length > 20);
      for (const sentence of sentences) {
        if (rootCauseKeywords.some(kw => kw.test(sentence)) && findings.length < 3) {
          const clean = sentence.substring(0, 150).trim();
          if (!findings.includes(clean)) findings.push(clean);
        }
      }
    }

    if (findings.length === 0) {
      return `Analiz Konusu: ${session.keyword}`;
    }

    return findings.slice(0, 5).join(' | ');
  };

  const buildSessionRow = (session: Session) => {
    const stage1Content = extractContent(session.stage_1_result);
    const stage2Content = extractContent(session.stage_2_result);
    const campaigns = extractMatchedCampaigns(stage1Content) + (extractMatchedCampaigns(stage2Content) ? ' | ' + extractMatchedCampaigns(stage2Content) : '');
    const rootCause = extractRootCause(session, stage1Content, stage2Content);
    const knowledgeBase = extractMatchedKnowledgeBase(stage1Content, stage2Content);
    return {
      id: session.id,
      session_id: session.session_id,
      keyword: session.keyword,
      status: session.status,
      eslesen_bilgi_bankasi: knowledgeBase || 'Eslesen bilgi bankasi bulunamadi',
      eslesen_kampanyalar: campaigns || 'Kampanya bilgisi bulunamadi',
      kok_neden: rootCause,
      created_at: session.created_at,
      updated_at: session.updated_at,
      stage_1_completed_at: session.stage_1_completed_at || '',
      stage_2_completed_at: session.stage_2_completed_at || '',
      stage_1_text: stage1Content?.raw || '',
      stage_2_text: stage2Content?.raw || '',
      stage_1_sections: stage1Content?.sections?.length || 0,
      stage_2_sections: stage2Content?.sections?.length || 0,
    };
  };

  const exportToJSON = (session: Session) => {
    const payload = {
      id: session.id,
      session_id: session.session_id,
      keyword: session.keyword,
      status: session.status,
      created_at: session.created_at,
      updated_at: session.updated_at,
      stage_1_completed_at: session.stage_1_completed_at,
      stage_2_completed_at: session.stage_2_completed_at,
      stage_1_result: session.stage_1_result,
      stage_2_result: session.stage_2_result,
      current_state: session.current_state,
      pending_input: session.pending_input,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, `sata-miner-${session.keyword.replace(/\s+/g, '-')}-${Date.now()}.json`);
  };

  const exportToCSV = (session: Session) => {
    const row = buildSessionRow(session);
    const ws = XLSX.utils.json_to_sheet([row]);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    triggerDownload(blob, `sata-miner-${session.keyword.replace(/\s+/g, '-')}-${Date.now()}.csv`);
  };

  const exportToExcel = (session: Session) => {
    const row = buildSessionRow(session);
    const wb = XLSX.utils.book_new();
    const summaryWs = XLSX.utils.json_to_sheet([row]);
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Ozet');

    const stage1 = extractContent(session.stage_1_result);
    if (stage1?.sections?.length) {
      const s1Rows = stage1.sections.map((s: any, i: number) => ({
        bolum_no: i + 1,
        baslik: s.title || '',
        icerik: s.content || '',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s1Rows), 'Asama 1');
    }

    const stage2 = extractContent(session.stage_2_result);
    if (stage2?.sections?.length) {
      const s2Rows = stage2.sections.map((s: any, i: number) => ({
        bolum_no: i + 1,
        baslik: s.title || '',
        icerik: s.content || '',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s2Rows), 'Asama 2');
    }

    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    triggerDownload(new Blob([buf], { type: 'application/octet-stream' }), `sata-miner-${session.keyword.replace(/\s+/g, '-')}-${Date.now()}.xlsx`);
  };

  const exportAll = async (format: 'json' | 'csv' | 'xlsx') => {
    if (filteredSessions.length === 0) {
      alert('Indirilebilir rapor bulunamadi.');
      return;
    }
    setBulkExporting(true);
    try {
      if (format === 'json') {
        const payload = filteredSessions.map((s) => {
          const s1 = extractContent(s.stage_1_result);
          const s2 = extractContent(s.stage_2_result);
          return {
            id: s.id,
            session_id: s.session_id,
            keyword: s.keyword,
            status: s.status,
            eslesen_bilgi_bankasi: extractMatchedKnowledgeBase(s1, s2) || 'Eslesen bilgi bankasi bulunamadi',
            eslesen_kampanyalar: (extractMatchedCampaigns(s1) + (extractMatchedCampaigns(s2) ? ' | ' + extractMatchedCampaigns(s2) : '')) || 'Kampanya bilgisi bulunamadi',
            kok_neden: extractRootCause(s, s1, s2),
            created_at: s.created_at,
            updated_at: s.updated_at,
            stage_1_completed_at: s.stage_1_completed_at,
            stage_2_completed_at: s.stage_2_completed_at,
            stage_1_result: s.stage_1_result,
            stage_2_result: s.stage_2_result,
          };
        });
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
        triggerDownload(blob, `sata-miner-tum-raporlar-${Date.now()}.json`);
      } else {
        const rows = filteredSessions.map(buildSessionRow);
        const ws = XLSX.utils.json_to_sheet(rows);
        if (format === 'csv') {
          const csv = XLSX.utils.sheet_to_csv(ws);
          const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
          triggerDownload(blob, `sata-miner-tum-raporlar-${Date.now()}.csv`);
        } else {
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, ws, 'Raporlar');
          const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
          triggerDownload(new Blob([buf], { type: 'application/octet-stream' }), `sata-miner-tum-raporlar-${Date.now()}.xlsx`);
        }
      }
    } catch (err) {
      console.error('Bulk export error:', err);
      alert('Toplu indirme sirasinda hata olustu.');
    } finally {
      setBulkExporting(false);
      setShowExportMenu(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="flex items-center gap-4 bg-white px-8 py-6 rounded-2xl shadow-xl">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <span className="text-xl font-semibold text-slate-700">Raporlar yükleniyor...</span>
        </div>
      </div>
    );
  }

  if (viewMode === 'detail' && selectedSession) {
    const stage1Content = extractContent(selectedSession.stage_1_result);
    const stage2Content = extractContent(selectedSession.stage_2_result);

    return (
      <>
        <div>
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <button
                onClick={() => {
                  setViewMode('list');
                  setSelectedSession(null);
                }}
                className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all font-semibold"
              >
                <ArrowLeft className="w-5 h-5" />
                Listeye Dön
              </button>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => exportToPDF(selectedSession)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl hover:from-red-700 hover:to-red-800 transition-all shadow-lg hover:shadow-xl font-semibold"
                >
                  <FileText className="w-5 h-5" />
                  PDF
                </button>
                <button
                  onClick={() => downloadFullReport(selectedSession)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-slate-700 to-slate-800 text-white rounded-xl hover:from-slate-800 hover:to-slate-900 transition-all shadow-lg hover:shadow-xl font-semibold"
                >
                  <Download className="w-5 h-5" />
                  Text
                </button>
                <button
                  onClick={() => exportToExcel(selectedSession)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-xl hover:from-emerald-700 hover:to-emerald-800 transition-all shadow-lg hover:shadow-xl font-semibold"
                >
                  <FileSpreadsheet className="w-5 h-5" />
                  Excel
                </button>
                <button
                  onClick={() => exportToCSV(selectedSession)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-teal-600 to-teal-700 text-white rounded-xl hover:from-teal-700 hover:to-teal-800 transition-all shadow-lg hover:shadow-xl font-semibold"
                >
                  <FileText className="w-5 h-5" />
                  CSV
                </button>
                <button
                  onClick={() => exportToJSON(selectedSession)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl font-semibold"
                >
                  <FileJson className="w-5 h-5" />
                  JSON
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-r from-slate-900 to-slate-700 rounded-2xl p-8 text-white mb-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-white/10 backdrop-blur-sm rounded-xl">
                      <BarChart3 className="w-8 h-8" />
                    </div>
                    <div>
                      <h1 className="text-3xl font-bold">{selectedSession.keyword}</h1>
                      <p className="text-slate-300 mt-1">Detaylı Analiz Raporu</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-sm text-slate-300">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span>{new Date(selectedSession.created_at).toLocaleString('tr-TR', {
                        dateStyle: 'long',
                        timeStyle: 'short'
                      })}</span>
                    </div>
                    {selectedSession.updated_at !== selectedSession.created_at && (
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>Güncellendi: {new Date(selectedSession.updated_at).toLocaleString('tr-TR', {
                          timeStyle: 'short'
                        })}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div>{getStatusBadge(selectedSession.status)}</div>
              </div>
            </div>

            {(() => {
              const metrics = extractMetrics(selectedSession);
              const stage1Content = extractContent(selectedSession.stage_1_result);
              const stage2Content = extractContent(selectedSession.stage_2_result);

              return (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                  <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold text-slate-900">Tamamlanma Oranı</h3>
                      <div className="p-2 bg-emerald-100 rounded-lg">
                        <CheckCircle className="w-5 h-5 text-emerald-600" />
                      </div>
                    </div>
                    <div className="relative pt-1">
                      <div className="flex mb-2 items-center justify-between">
                        <div>
                          <span className="text-4xl font-bold text-emerald-600">{metrics.completionRate}%</span>
                        </div>
                      </div>
                      <div className="overflow-hidden h-3 mb-4 text-xs flex rounded-full bg-slate-200">
                        <div
                          style={{ width: `${metrics.completionRate}%` }}
                          className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500"
                        ></div>
                      </div>
                      <p className="text-sm text-slate-600">
                        {metrics.completionRate === 100 ? 'Tüm aşamalar tamamlandı' :
                         metrics.completionRate === 50 ? 'Stage 1 tamamlandı' : 'İşlem devam ediyor'}
                      </p>
                    </div>
                  </div>

                  <div
                    onClick={() => setShowStatsModal(true)}
                    className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 cursor-pointer hover:shadow-2xl hover:scale-105 transition-all duration-200 group"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold text-slate-900">İçerik İstatistikleri</h3>
                      <div className="p-2 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition-colors">
                        <FileText className="w-5 h-5 text-blue-600" />
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-slate-600">Toplam Kelime</span>
                          <span className="text-2xl font-bold text-blue-600">{metrics.totalWords.toLocaleString()}</span>
                        </div>
                        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-blue-500 to-blue-600" style={{ width: '100%' }}></div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div className="bg-slate-50 rounded-lg p-3">
                          <p className="text-xs text-slate-500 mb-1">Stage 1</p>
                          <p className="text-lg font-bold text-slate-900">{metrics.stage1Words}</p>
                        </div>
                        <div className="bg-slate-50 rounded-lg p-3">
                          <p className="text-xs text-slate-500 mb-1">Stage 2</p>
                          <p className="text-lg font-bold text-slate-900">{metrics.stage2Words}</p>
                        </div>
                      </div>
                      <div className="text-center pt-2 border-t border-slate-200">
                        <span className="text-xs text-blue-600 font-semibold group-hover:text-blue-700">Detayları Görmek İçin Tıklayın →</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold text-slate-900">Süre Bilgisi</h3>
                      <div className="p-2 bg-amber-100 rounded-lg">
                        <Clock className="w-5 h-5 text-amber-600" />
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <span className="text-4xl font-bold text-amber-600">{metrics.processingTime}</span>
                        <span className="text-lg text-slate-600 ml-2">dakika</span>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-600">Bölüm Sayısı</span>
                          <span className="font-bold text-slate-900">{metrics.totalSections}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-600">Ortalama/Bölüm</span>
                          <span className="font-bold text-slate-900">
                            {metrics.totalSections > 0 ? Math.round(metrics.totalWords / metrics.totalSections) : 0} kelime
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {(() => {
              const metrics = extractMetrics(selectedSession);
              if (metrics.keyInsights.length === 0) return null;

              return (
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl shadow-xl border border-blue-200 p-8 mb-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl shadow-lg">
                      <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900">Önemli Noktalar</h3>
                      <p className="text-slate-600">Analizden çıkan ana bulgular</p>
                    </div>
                  </div>
                  <div className="grid gap-4">
                    {metrics.keyInsights.map((insight, idx) => (
                      <div key={idx} className="bg-white rounded-xl p-5 shadow-md border border-blue-100 hover:shadow-lg transition-shadow">
                        <div className="flex items-start gap-4">
                          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 text-white flex items-center justify-center font-bold text-sm shadow-md">
                            {idx + 1}
                          </div>
                          <p className="text-slate-700 leading-relaxed flex-1">{insight}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {selectedSession.status === 'waiting_input' && selectedSession.pending_input && (
              <div className="mb-6 p-6 bg-amber-50 border-2 border-amber-200 rounded-2xl">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-amber-500 rounded-xl">
                    <AlertCircle className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-amber-900 mb-2">İnsan Onayı Gerekiyor</h3>
                    <p className="text-amber-800">
                      {selectedSession.pending_input.message || 'Bu rapor onayınızı bekliyor. Ana sayfadan devam edebilirsiniz.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {(() => {
              const metrics = extractMetrics(selectedSession);
              const maxWords = Math.max(metrics.stage1Words, metrics.stage2Words);

              return (
                <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8 mb-6">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-gradient-to-br from-slate-700 to-slate-900 rounded-xl shadow-lg">
                      <BarChart3 className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900">Aşamalar Karşılaştırması</h3>
                      <p className="text-slate-600">İçerik detaylarının görsel analizi</p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-4 h-4 rounded bg-gradient-to-r from-emerald-500 to-emerald-600"></div>
                          <span className="font-semibold text-slate-900">Stage 1 - Araştırma ve Analiz</span>
                        </div>
                        <span className="text-lg font-bold text-emerald-600">{metrics.stage1Words.toLocaleString()} kelime</span>
                      </div>
                      <div className="relative h-12 bg-slate-100 rounded-xl overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-emerald-600 flex items-center justify-end pr-4 text-white font-bold text-sm transition-all duration-700"
                          style={{ width: maxWords > 0 ? `${(metrics.stage1Words / maxWords) * 100}%` : '0%' }}
                        >
                          {metrics.stage1Sections} bölüm
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-4 h-4 rounded bg-gradient-to-r from-blue-500 to-blue-600"></div>
                          <span className="font-semibold text-slate-900">Stage 2 - Blog İçeriği</span>
                        </div>
                        <span className="text-lg font-bold text-blue-600">{metrics.stage2Words.toLocaleString()} kelime</span>
                      </div>
                      <div className="relative h-12 bg-slate-100 rounded-xl overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-blue-600 flex items-center justify-end pr-4 text-white font-bold text-sm transition-all duration-700"
                          style={{ width: maxWords > 0 ? `${(metrics.stage2Words / maxWords) * 100}%` : '0%' }}
                        >
                          {metrics.stage2Sections} bölüm
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200">
                      <div className="text-center">
                        <p className="text-sm text-slate-500 mb-1">Toplam İçerik</p>
                        <p className="text-2xl font-bold text-slate-900">{metrics.totalWords.toLocaleString()}</p>
                        <p className="text-xs text-slate-500">kelime</p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-slate-500 mb-1">Toplam Bölüm</p>
                        <p className="text-2xl font-bold text-slate-900">{metrics.totalSections}</p>
                        <p className="text-xs text-slate-500">bölüm</p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-slate-500 mb-1">Ortalama Uzunluk</p>
                        <p className="text-2xl font-bold text-slate-900">
                          {metrics.totalSections > 0 ? Math.round(metrics.totalWords / metrics.totalSections) : 0}
                        </p>
                        <p className="text-xs text-slate-500">kelime/bölüm</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex gap-3 mb-6">
              <button
                onClick={() => setActiveStage('both')}
                className={`flex-1 px-6 py-3 rounded-xl font-semibold transition-all ${
                  activeStage === 'both'
                    ? 'bg-slate-900 text-white shadow-lg'
                    : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-slate-300'
                }`}
              >
                <Layers className="w-5 h-5 inline mr-2" />
                Tüm Aşamalar
              </button>
              <button
                onClick={() => setActiveStage('stage1')}
                className={`flex-1 px-6 py-3 rounded-xl font-semibold transition-all ${
                  activeStage === 'stage1'
                    ? 'bg-emerald-600 text-white shadow-lg'
                    : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-slate-300'
                }`}
              >
                <Database className="w-5 h-5 inline mr-2" />
                Stage 1: Araştırma
              </button>
              <button
                onClick={() => setActiveStage('stage2')}
                className={`flex-1 px-6 py-3 rounded-xl font-semibold transition-all ${
                  activeStage === 'stage2'
                    ? 'bg-blue-600 text-white shadow-lg'
                    : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-slate-300'
                }`}
              >
                <FileText className="w-5 h-5 inline mr-2" />
                Stage 2: Blog Önerileri
              </button>
            </div>
          </div>

          {(activeStage === 'both' || activeStage === 'stage1') && stage1Content && (
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-500 to-emerald-600 p-6 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl">
                      <Database className="w-7 h-7" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">Stage 1: Araştırma ve Analiz Raporu</h2>
                      <p className="text-emerald-100 mt-1">
                        {selectedSession.stage_1_completed_at && new Date(selectedSession.stage_1_completed_at).toLocaleString('tr-TR', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => downloadAsText(stage1Content.raw, selectedSession.keyword, 'stage1-arastirma')}
                    className="flex items-center gap-2 px-5 py-2.5 bg-white text-emerald-600 rounded-xl hover:bg-emerald-50 transition-all shadow-lg font-semibold"
                  >
                    <Download className="w-5 h-5" />
                    İndir
                  </button>
                </div>
              </div>

              <div className="p-8">
                <div className="prose prose-lg prose-slate max-w-none">
                  <div className="space-y-8">
                    {stage1Content.sections.map((section, idx) => (
                      <div key={idx} className="scroll-mt-8">
                        {section.title && (
                          <div className="flex items-start gap-4 mb-4 pb-4 border-b-2 border-emerald-200">
                            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white flex items-center justify-center text-lg font-bold shadow-lg">
                              {idx + 1}
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 pt-2">{section.title}</h3>
                          </div>
                        )}
                        <div className="text-slate-700 text-lg leading-relaxed space-y-4 pl-16">
                          {section.content.split('\n\n').map((paragraph, pIdx) => (
                            <p key={pIdx} className="text-justify">
                              {paragraph.split('\n').map((line, lIdx) => (
                                <span key={lIdx}>
                                  {line}
                                  {lIdx < paragraph.split('\n').length - 1 && <br />}
                                </span>
                              ))}
                            </p>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {(activeStage === 'both' || activeStage === 'stage2') && stage2Content && (
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-6 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl">
                      <FileText className="w-7 h-7" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">Stage 2: Blog Başlık ve Taslak Önerileri</h2>
                      <p className="text-blue-100 mt-1">
                        {selectedSession.stage_2_completed_at && new Date(selectedSession.stage_2_completed_at).toLocaleString('tr-TR', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => downloadAsText(stage2Content.raw, selectedSession.keyword, 'stage2-blog-onerileri')}
                    className="flex items-center gap-2 px-5 py-2.5 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition-all shadow-lg font-semibold"
                  >
                    <Download className="w-5 h-5" />
                    İndir
                  </button>
                </div>
              </div>

              <div className="p-8">
                <div className="prose prose-lg prose-slate max-w-none">
                  <div className="space-y-8">
                    {stage2Content.sections.map((section, idx) => (
                      <div key={idx} className="scroll-mt-8">
                        {section.title && (
                          <div className="flex items-start gap-4 mb-4 pb-4 border-b-2 border-blue-200">
                            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center text-lg font-bold shadow-lg">
                              {idx + 1}
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 pt-2">{section.title}</h3>
                          </div>
                        )}
                        <div className="text-slate-700 text-lg leading-relaxed space-y-4 pl-16">
                          {section.content.split('\n\n').map((paragraph, pIdx) => (
                            <p key={pIdx} className="text-justify">
                              {paragraph.split('\n').map((line, lIdx) => (
                                <span key={lIdx}>
                                  {line}
                                  {lIdx < paragraph.split('\n').length - 1 && <br />}
                                </span>
                              ))}
                            </p>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {selectedSession.status === 'completed' && !stage1Content && !stage2Content && (
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-16 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-slate-100 mb-6">
                <FileText className="w-10 h-10 text-slate-400" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">İçerik Bulunamadı</h3>
              <p className="text-slate-600">Bu rapor için üretilen içerik tespit edilemedi.</p>
            </div>
          )}
        </div>
      </div>

        <StatsModal />
      </>
    );
  }

  return (
    <div>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/sata-miner')}
                className="p-2.5 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <ArrowLeft className="w-6 h-6 text-slate-600" />
              </button>
              <div>
                <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                  Analiz Raporları
                </h1>
                <p className="text-slate-600 mt-2 text-lg">
                  Tüm araştırma ve analiz raporlarınız
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl p-4 border border-slate-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-slate-900 rounded-lg">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-600">Toplam Rapor</p>
                  <p className="text-2xl font-bold text-slate-900">{sessions.length}</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-xl p-4 border border-emerald-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-600 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-emerald-700">Tamamlandı</p>
                  <p className="text-2xl font-bold text-emerald-900">{sessions.filter(s => s.status === 'completed').length}</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-4 border border-amber-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-600 rounded-lg">
                  <Clock className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-amber-700">Bekliyor</p>
                  <p className="text-2xl font-bold text-amber-900">{sessions.filter(s => s.status === 'waiting_input').length}</p>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-4 border border-red-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-red-600 rounded-lg">
                  <XCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-red-700">Başarısız</p>
                  <p className="text-2xl font-bold text-red-900">{sessions.filter(s => s.status === 'failed').length}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-3 flex-wrap">
            <button
              onClick={() => setFilter('all')}
              className={`px-6 py-2.5 rounded-xl font-semibold transition-all ${
                filter === 'all'
                  ? 'bg-slate-900 text-white shadow-lg ring-2 ring-slate-300'
                  : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Filter className="w-4 h-4 inline mr-2" />
              Tümü ({sessions.length})
            </button>
            <button
              onClick={() => setFilter('completed')}
              className={`px-6 py-2.5 rounded-xl font-semibold transition-all ${
                filter === 'completed'
                  ? 'bg-emerald-600 text-white shadow-lg ring-2 ring-emerald-300'
                  : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-slate-300'
              }`}
            >
              <CheckCircle className="w-4 h-4 inline mr-2" />
              Tamamlandı
            </button>
            <button
              onClick={() => setFilter('waiting_input')}
              className={`px-6 py-2.5 rounded-xl font-semibold transition-all ${
                filter === 'waiting_input'
                  ? 'bg-amber-600 text-white shadow-lg ring-2 ring-amber-300'
                  : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Clock className="w-4 h-4 inline mr-2" />
              Bekliyor
            </button>
            <button
              onClick={() => setFilter('failed')}
              className={`px-6 py-2.5 rounded-xl font-semibold transition-all ${
                filter === 'failed'
                  ? 'bg-red-600 text-white shadow-lg ring-2 ring-red-300'
                  : 'bg-white text-slate-700 border-2 border-slate-200 hover:border-slate-300'
              }`}
            >
              <XCircle className="w-4 h-4 inline mr-2" />
              Başarısız
            </button>

            <div className="relative ml-auto">
              <button
                onClick={() => setShowExportMenu(showExportMenu === 'bulk' ? null : 'bulk')}
                disabled={bulkExporting || filteredSessions.length === 0}
                className="px-6 py-2.5 rounded-xl font-semibold transition-all bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {bulkExporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Package className="w-4 h-4" />
                )}
                Tum Verileri Indir ({filteredSessions.length})
                <ChevronDown className={`w-4 h-4 transition-transform ${showExportMenu === 'bulk' ? 'rotate-180' : ''}`} />
              </button>
              {showExportMenu === 'bulk' && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(null)} />
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                    <button
                      onClick={() => exportAll('xlsx')}
                      className="w-full px-4 py-3 text-left hover:bg-emerald-50 transition-colors flex items-center gap-3 border-b border-slate-100"
                    >
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">Excel (.xlsx)</div>
                        <div className="text-xs text-slate-500">Tum raporlar tek sayfada</div>
                      </div>
                    </button>
                    <button
                      onClick={() => exportAll('csv')}
                      className="w-full px-4 py-3 text-left hover:bg-teal-50 transition-colors flex items-center gap-3 border-b border-slate-100"
                    >
                      <FileText className="w-5 h-5 text-teal-600" />
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">CSV</div>
                        <div className="text-xs text-slate-500">Elektronik tablo uyumlu</div>
                      </div>
                    </button>
                    <button
                      onClick={() => exportAll('json')}
                      className="w-full px-4 py-3 text-left hover:bg-blue-50 transition-colors flex items-center gap-3"
                    >
                      <FileJson className="w-5 h-5 text-blue-600" />
                      <div>
                        <div className="font-semibold text-slate-900 text-sm">JSON</div>
                        <div className="text-xs text-slate-500">Ham analiz verisi</div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-16 text-center">
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-slate-100 mb-6">
              <Database className="w-12 h-12 text-slate-400" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">Henüz Rapor Yok</h3>
            <p className="text-slate-600 mb-6">Yeni bir arama yaparak ilk raporunuzu oluşturun</p>
            <button
              onClick={() => navigate('/sata-miner')}
              className="px-8 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl font-semibold"
            >
              <Search className="w-5 h-5 inline mr-2" />
              Yeni Arama Yap
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredSessions.map((session) => {
              const stage1Content = extractContent(session.stage_1_result);
              const stage2Content = extractContent(session.stage_2_result);
              const hasStage1 = stage1Content && stage1Content.sections.length > 0;
              const hasStage2 = stage2Content && stage2Content.sections.length > 0;

              return (
                <div
                  key={session.id}
                  className="bg-white rounded-xl shadow-lg border border-slate-200 hover:shadow-xl transition-all duration-300"
                >
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="p-2.5 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg shadow-lg">
                            <Search className="w-5 h-5 text-white" />
                          </div>
                          <h3 className="text-xl font-bold text-slate-900">
                            {session.keyword}
                          </h3>
                        </div>
                        <div className="flex items-center gap-6 text-sm text-slate-600 mb-4">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            <span>{new Date(session.created_at).toLocaleString('tr-TR', {
                              dateStyle: 'medium',
                              timeStyle: 'short'
                            })}</span>
                          </div>
                          {session.updated_at !== session.created_at && (
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4" />
                              <span>Güncellendi: {new Date(session.updated_at).toLocaleString('tr-TR', {
                                timeStyle: 'short'
                              })}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          {getStatusBadge(session.status)}
                          {hasStage1 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold">
                              <FileCheck className="w-3.5 h-3.5" />
                              Stage 1
                            </span>
                          )}
                          {hasStage2 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold">
                              <Sparkles className="w-3.5 h-3.5" />
                              Stage 2
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {session.status === 'completed' && (hasStage1 || hasStage2) && (
                          <>
                            <div className="relative">
                              <button
                                onClick={() => setShowExportMenu(showExportMenu === session.id ? null : session.id)}
                                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-lg hover:from-emerald-700 hover:to-emerald-800 transition-all shadow-md hover:shadow-lg font-semibold text-sm"
                                title="Veriyi indir"
                              >
                                <Download className="w-4 h-4" />
                                Indir
                                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showExportMenu === session.id ? 'rotate-180' : ''}`} />
                              </button>
                              {showExportMenu === session.id && (
                                <>
                                  <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(null)} />
                                  <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                                    <button
                                      onClick={() => { exportToPDF(session); setShowExportMenu(null); }}
                                      className="w-full px-4 py-2.5 text-left hover:bg-red-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                                    >
                                      <FileText className="w-4 h-4 text-red-600" />
                                      <span className="font-medium text-slate-900">PDF</span>
                                    </button>
                                    <button
                                      onClick={() => { exportToExcel(session); setShowExportMenu(null); }}
                                      className="w-full px-4 py-2.5 text-left hover:bg-emerald-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                                    >
                                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                                      <span className="font-medium text-slate-900">Excel (.xlsx)</span>
                                    </button>
                                    <button
                                      onClick={() => { exportToCSV(session); setShowExportMenu(null); }}
                                      className="w-full px-4 py-2.5 text-left hover:bg-teal-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                                    >
                                      <FileText className="w-4 h-4 text-teal-600" />
                                      <span className="font-medium text-slate-900">CSV</span>
                                    </button>
                                    <button
                                      onClick={() => { exportToJSON(session); setShowExportMenu(null); }}
                                      className="w-full px-4 py-2.5 text-left hover:bg-blue-50 transition-colors flex items-center gap-3 text-sm border-b border-slate-100"
                                    >
                                      <FileJson className="w-4 h-4 text-blue-600" />
                                      <span className="font-medium text-slate-900">JSON</span>
                                    </button>
                                    <button
                                      onClick={() => { downloadFullReport(session); setShowExportMenu(null); }}
                                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 transition-colors flex items-center gap-3 text-sm"
                                    >
                                      <FileText className="w-4 h-4 text-slate-600" />
                                      <span className="font-medium text-slate-900">Text (.txt)</span>
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                            <button
                              onClick={() => {
                                setSelectedSession(session);
                                setViewMode('detail');
                              }}
                              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all shadow-md hover:shadow-lg font-semibold text-sm"
                            >
                              <Eye className="w-4 h-4" />
                              Detaylı Görüntüle
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => handleDelete(session.id)}
                          disabled={deletingId === session.id}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Sil"
                        >
                          {deletingId === session.id ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <Trash2 className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <StatsModal />
    </div>
  );
}
