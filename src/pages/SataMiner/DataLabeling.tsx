import { useState, useEffect, useCallback, useRef } from 'react';
import { Tags, Plus, Trash2, CreditCard as Edit3, Check, X, Upload, Download, Search, FileText, AlertCircle, Loader2, ChevronDown, ChevronUp, RotateCcw, Brain, TrendingUp, Lightbulb, BarChart3, MessageSquare, Sparkles, ThumbsUp, ThumbsDown, Minus, Cpu, Eye, EyeOff, Code2, Copy } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { supabase } from '../../lib/supabase';
import { parseExcelWorkbook, type ExcelRow } from '../../lib/excelParser';

interface LabelingRule {
  id: string;
  tenant_id: string;
  topic: string;
  keywords: string[];
  regex_patterns: string[];
  color: string;
  created_at: string;
}

interface DetectionDetail {
  etiket: string;
  kolon: string;
  neden: string;
  ifade: string;
}

interface ClassifiedRow {
  index: number;
  row: ExcelRow;
  keywordLabels: { topic: string; keyword: string; color: string }[];
  llmLabels: string[];
  llmDetails: DetectionDetail[];
  allLabels: string[];
}

interface AIAnalysis {
  summary: string;
  sentiment: { label: string; score: number; distribution: Record<string, number> };
  categories: { name: string; count: number; percentage: number }[];
  recommendations: string[];
  topIssues: { issue: string; frequency: number; severity: string }[];
  customerInsights: string[];
}

const PRESET_COLORS = [
  '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
  '#EC4899', '#06B6D4', '#F97316', '#14B8A6', '#6366F1',
  '#84CC16', '#E11D48',
];

const BATCH_SIZE = 10;

export function DataLabeling() {
  const { userProfile } = useAuth();
  const { language } = useLanguage();
  const t = language === 'tr';

  const [rules, setRules] = useState<LabelingRule[]>([]);
  const [loadingRules, setLoadingRules] = useState(true);
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [editingRule, setEditingRule] = useState<LabelingRule | null>(null);
  const [ruleTopic, setRuleTopic] = useState('');
  const [ruleKeywords, setRuleKeywords] = useState('');
  const [ruleColor, setRuleColor] = useState(PRESET_COLORS[0]);
  const [ruleRegex, setRuleRegex] = useState('');
  const [regexError, setRegexError] = useState('');
  const [savingRule, setSavingRule] = useState(false);

  const [excelData, setExcelData] = useState<ExcelRow[]>([]);
  const [excelHeaders, setExcelHeaders] = useState<string[]>([]);
  const [excelFileName, setExcelFileName] = useState('');
  const [inputText, setInputText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [expandedRules, setExpandedRules] = useState(false);

  const [results, setResults] = useState<ClassifiedRow[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [filterLabel, setFilterLabel] = useState<string>('all');
  const [expandedRow, setExpandedRow] = useState<number | null>(null);

  // LLM classification
  const [llmRunning, setLlmRunning] = useState(false);
  const [llmProgress, setLlmProgress] = useState({ done: 0, total: 0 });
  const [llmError, setLlmError] = useState('');

  // AI Insight analysis
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [activeInsightTab, setActiveInsightTab] = useState<'overview' | 'categories' | 'issues' | 'recommendations'>('overview');

  const fetchRules = useCallback(async () => {
    if (!userProfile?.tenant_id) return;
    setLoadingRules(true);
    const { data } = await supabase
      .from('labeling_rules')
      .select('*')
      .eq('tenant_id', userProfile.tenant_id)
      .order('created_at', { ascending: true });
    setRules(data || []);
    setLoadingRules(false);
  }, [userProfile?.tenant_id]);

  useEffect(() => { fetchRules(); }, [fetchRules]);

  // Rule CRUD
  const openAddForm = () => {
    setEditingRule(null);
    setRuleTopic('');
    setRuleKeywords('');
    setRuleRegex('');
    setRegexError('');
    setRuleColor(PRESET_COLORS[rules.length % PRESET_COLORS.length]);
    setShowRuleForm(true);
  };

  const openEditForm = (rule: LabelingRule) => {
    setEditingRule(rule);
    setRuleTopic(rule.topic);
    setRuleKeywords(rule.keywords.join('\n'));
    setRuleRegex((rule.regex_patterns || []).join('\n'));
    setRegexError('');
    setRuleColor(rule.color);
    setShowRuleForm(true);
  };

  const validateRegex = (pattern: string): boolean => {
    try { new RegExp(pattern, 'gi'); return true; } catch { return false; }
  };

  const saveRule = async () => {
    if (!ruleTopic.trim() || !userProfile?.tenant_id) return;
    const keywords = ruleKeywords.split(/[,;\n\r]+/).map(k => k.trim().toLowerCase()).filter(Boolean);
    const regexPatterns = ruleRegex.split(/[\n\r]+/).map(r => r.trim()).filter(Boolean);
    const invalidRegex = regexPatterns.find(p => !validateRegex(p));
    if (invalidRegex) { setRegexError(`${t ? 'Gecersiz regex' : 'Invalid regex'}: ${invalidRegex}`); return; }
    if (keywords.length === 0 && regexPatterns.length === 0) { setRegexError(t ? 'En az bir anahtar kelime veya regex giriniz.' : 'Enter at least one keyword or regex.'); return; }
    setSavingRule(true);
    setRegexError('');
    if (editingRule) {
      await supabase.from('labeling_rules')
        .update({ topic: ruleTopic.trim(), keywords, regex_patterns: regexPatterns, color: ruleColor, updated_at: new Date().toISOString() })
        .eq('id', editingRule.id);
    } else {
      await supabase.from('labeling_rules')
        .insert({ tenant_id: userProfile.tenant_id, topic: ruleTopic.trim(), keywords, regex_patterns: regexPatterns, color: ruleColor, created_by: userProfile.id });
    }
    setSavingRule(false);
    setShowRuleForm(false);
    fetchRules();
  };

  const deleteRule = async (id: string) => {
    await supabase.from('labeling_rules').delete().eq('id', id);
    fetchRules();
  };

  // Keyword + regex labeling (client-side)
  const keywordLabel = (content: string, answer: string): ClassifiedRow['keywordLabels'] => {
    const combined = `${content} ${answer}`;
    const combinedLower = combined.toLowerCase();
    const matched: ClassifiedRow['keywordLabels'] = [];
    for (const rule of rules) {
      let found = false;
      for (const kw of rule.keywords) {
        if (combinedLower.includes(kw)) {
          matched.push({ topic: rule.topic, keyword: kw, color: rule.color });
          found = true;
          break;
        }
      }
      if (!found && rule.regex_patterns?.length > 0) {
        for (const pattern of rule.regex_patterns) {
          try {
            const re = new RegExp(pattern, 'gi');
            const match = re.exec(combined);
            if (match) {
              matched.push({ topic: rule.topic, keyword: `[regex] ${match[0]}`, color: rule.color });
              break;
            }
          } catch { /* skip invalid regex */ }
        }
      }
    }
    return matched;
  };

  // File upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const { rows, headers } = parseExcelWorkbook(buffer);
      setExcelData(rows);
      setExcelHeaders(headers);
      setExcelFileName(file.name);
      setInputText('');
    } catch (err: any) {
      setExcelData([]);
      setExcelHeaders([]);
      setExcelFileName('');
      setLlmError(err.message || 'Excel parse error');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const clearExcel = () => {
    setExcelData([]);
    setExcelHeaders([]);
    setExcelFileName('');
    setResults([]);
    setShowResults(false);
    setAiAnalysis(null);
    setLlmError('');
  };

  // Step 1: Keyword labeling
  const runKeywordLabeling = () => {
    let rows: ExcelRow[];
    if (excelData.length > 0) {
      rows = excelData;
    } else if (inputText.trim()) {
      const lines = inputText.split('\n').filter(l => l.trim());
      rows = lines.map((line, i) => ({
        record_index: i + 1,
        source_row: i + 1,
        CONTENT: line,
        ANSWER: '',
        extraColumns: {},
      }));
    } else return;

    const classified: ClassifiedRow[] = rows.map((row, i) => ({
      index: i,
      row,
      keywordLabels: keywordLabel(row.CONTENT, row.ANSWER),
      llmLabels: [],
      llmDetails: [],
      allLabels: [],
    }));
    classified.forEach(r => {
      r.allLabels = [...new Set(r.keywordLabels.map(kl => kl.topic))];
    });
    setResults(classified);
    setShowResults(true);
    setFilterLabel('all');
    setAiAnalysis(null);
    setAiError('');
    setLlmError('');
  };

  // Step 2: LLM classification engine
  const runLLMClassification = async () => {
    if (!userProfile?.tenant_id || results.length === 0) return;
    setLlmRunning(true);
    setLlmError('');

    const { data: session } = await supabase.auth.getSession();
    const token = session?.session?.access_token;
    if (!token) { setLlmError('Auth required'); setLlmRunning(false); return; }

    const allRows = results.map(r => ({
      index: r.index,
      CONTENT: r.row.CONTENT,
      ANSWER: r.row.ANSWER,
    }));

    const batches: typeof allRows[] = [];
    for (let i = 0; i < allRows.length; i += BATCH_SIZE) {
      batches.push(allRows.slice(i, i + BATCH_SIZE));
    }

    setLlmProgress({ done: 0, total: batches.length });
    const allLlmResults: Map<number, { labels: string[]; details: DetectionDetail[] }> = new Map();
    const errors: string[] = [];

    for (let bi = 0; bi < batches.length; bi++) {
      try {
        const res = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/classify-labeling-data`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ tenantId: userProfile.tenant_id, rows: batches[bi], batchIndex: bi }),
          }
        );
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          errors.push(`Batch ${bi + 1}: ${body.error || res.status}`);
        } else {
          const body = await res.json();
          if (body.success && Array.isArray(body.results)) {
            for (const r of body.results) {
              allLlmResults.set(r.index, {
                labels: r.etiketler || [],
                details: r.detaylar || [],
              });
            }
          }
        }
      } catch (err: any) {
        errors.push(`Batch ${bi + 1}: ${err.message}`);
      }
      setLlmProgress({ done: bi + 1, total: batches.length });
    }

    setResults(prev => prev.map(row => {
      const llm = allLlmResults.get(row.index);
      const llmLabels = llm?.labels || [];
      const llmDetails = llm?.details || [];
      const allLabels = [...new Set([...row.keywordLabels.map(kl => kl.topic), ...llmLabels])];
      return { ...row, llmLabels, llmDetails, allLabels };
    }));

    if (errors.length > 0) setLlmError(errors.join('; '));
    setLlmRunning(false);
  };

  // AI Insight analysis
  const runAIAnalysis = async () => {
    if (!userProfile?.tenant_id || results.length === 0) return;
    setAiLoading(true);
    setAiError('');
    setAiAnalysis(null);
    try {
      const items = results.map(r => ({
        index: r.index,
        text: `${r.row.CONTENT} ${r.row.ANSWER}`.trim(),
        labels: r.allLabels,
      }));
      const labeledTopics = [...new Set(rules.map(r => r.topic))];
      const { data: session } = await supabase.auth.getSession();
      const token = session?.session?.access_token;
      if (!token) throw new Error('Auth required');

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/analyze-labeling-data`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId: userProfile.tenant_id, items, labeledTopics }),
        }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }
      const body = await res.json();
      if (!body.success || !body.analysis) throw new Error(body.error || 'Invalid response');
      const analysis = body.analysis;
      setAiAnalysis(analysis);
      setActiveInsightTab('overview');

      const labelDist: Record<string, number> = {};
      results.forEach(r => r.allLabels.forEach(l => { labelDist[l] = (labelDist[l] || 0) + 1; }));
      const labeledCnt = results.filter(r => r.allLabels.length > 0).length;

      await supabase.from('labeling_analysis_reports').insert({
        tenant_id: userProfile.tenant_id,
        title: excelFileName || (t ? 'Metin Analizi' : 'Text Analysis'),
        source_type: excelData.length > 0 ? 'excel' : 'text',
        source_name: excelFileName || null,
        total_records: results.length,
        labeled_count: labeledCnt,
        unlabeled_count: results.length - labeledCnt,
        label_distribution: labelDist,
        sentiment_label: analysis.sentiment?.label,
        sentiment_score: analysis.sentiment?.score,
        sentiment_distribution: analysis.sentiment?.distribution,
        categories: analysis.categories,
        top_issues: analysis.topIssues,
        recommendations: analysis.recommendations,
        customer_insights: analysis.customerInsights,
        summary: analysis.summary,
      });
    } catch (err: any) {
      setAiError(err.message || 'AI analysis failed');
    } finally {
      setAiLoading(false);
    }
  };

  // Stats
  const allLabelSet = new Set<string>();
  results.forEach(r => r.allLabels.forEach(l => allLabelSet.add(l)));
  const uniqueLabels = [...allLabelSet];

  const labelStats = uniqueLabels.map(label => {
    const count = results.filter(r => r.allLabels.includes(label)).length;
    const rule = rules.find(r => r.topic === label);
    return { label, count, color: rule?.color || '#6366F1' };
  }).sort((a, b) => b.count - a.count);

  const unlabeledCount = results.filter(r => r.allLabels.length === 0).length;
  const hasLlmResults = results.some(r => r.llmLabels.length > 0 || r.llmDetails.length > 0);

  const filteredResults = filterLabel === 'all'
    ? results
    : filterLabel === 'unlabeled'
      ? results.filter(r => r.allLabels.length === 0)
      : results.filter(r => r.allLabels.includes(filterLabel));

  const exportResults = () => {
    const rows = results.map(r => {
      const base: Record<string, string> = {
        satir: String(r.row.record_index),
        CONTENT: r.row.CONTENT,
        ANSWER: r.row.ANSWER,
        ETIKETLER: r.allLabels.join('; ') || 'ETİKET YOK',
        KEYWORD_ETIKETLER: r.keywordLabels.map(m => m.topic).join('; '),
        LLM_ETIKETLER: r.llmLabels.join('; '),
      };
      if (r.llmDetails.length > 0) {
        base.TESPIT_EDILEN_KOLON = r.llmDetails.map(d => d.kolon).join('; ');
        base.TESPIT_NEDENI = r.llmDetails.map(d => d.neden).join(' | ');
        base.TESPIT_EDILEN_IFADE = r.llmDetails.map(d => d.ifade).join(' | ');
      }
      for (const [k, v] of Object.entries(r.row.extraColumns)) {
        base[k] = v;
      }
      return base;
    });
    const headers = Object.keys(rows[0] || {});
    const csvLines = [
      headers.join(','),
      ...rows.map(r => headers.map(h => `"${(r[h] || '').replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `siniflandirma_sonuclari_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sentimentIcon = (label: string) => {
    const lower = (label || '').toLowerCase();
    if (lower.includes('pozitif') || lower.includes('positive')) return <ThumbsUp className="w-5 h-5" />;
    if (lower.includes('negatif') || lower.includes('negative')) return <ThumbsDown className="w-5 h-5" />;
    return <Minus className="w-5 h-5" />;
  };
  const sentimentColor = (label: string) => {
    const lower = (label || '').toLowerCase();
    if (lower.includes('pozitif') || lower.includes('positive')) return 'text-emerald-400';
    if (lower.includes('negatif') || lower.includes('negative')) return 'text-red-400';
    return 'text-amber-400';
  };
  const severityColor = (sev: string) => {
    const l = (sev || '').toLowerCase();
    if (l.includes('yüksek') || l === 'high') return 'bg-red-500/20 text-red-400 border-red-500/30';
    if (l.includes('orta') || l === 'medium') return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/20">
              <Tags className="w-6 h-6 text-emerald-400" />
            </div>
            {t ? 'Veri Etiketleme & Sınıflandırma' : 'Data Labeling & Classification'}
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            {t ? 'Anahtar kelime etiketleme + LLM sınıflandırma motoru + AI analiz' : 'Keyword labeling + LLM classification engine + AI analysis'}
          </p>
        </div>

        {/* Rules Section */}
        <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50">
          <div className="flex items-center justify-between p-5 cursor-pointer" onClick={() => setExpandedRules(!expandedRules)}>
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold text-white">{t ? 'Etiketleme Kuralları' : 'Labeling Rules'}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-700 text-slate-300">{rules.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={(e) => { e.stopPropagation(); openAddForm(); }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors">
                <Plus className="w-4 h-4" /> {t ? 'Kural Ekle' : 'Add Rule'}
              </button>
              {expandedRules ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </div>
          </div>
          {expandedRules && (
            <div className="px-5 pb-5 border-t border-slate-700/50 pt-4">
              {loadingRules ? (
                <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 text-emerald-400 animate-spin" /></div>
              ) : rules.length === 0 ? (
                <div className="text-center py-8">
                  <Tags className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                  <p className="text-slate-400 text-sm">{t ? 'Henüz kural eklenmemiş.' : 'No rules yet.'}</p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {rules.map(rule => (
                    <div key={rule.id} className="bg-slate-900/60 rounded-xl border border-slate-700/50 p-4 group hover:border-slate-600/70 transition-colors">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: rule.color }} />
                          <h3 className="font-semibold text-white text-sm">{rule.topic}</h3>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => openEditForm(rule)} className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteRule(rule.id)} className="p-1 hover:bg-red-900/50 rounded text-slate-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {rule.keywords.slice(0, 6).map((kw, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-md text-xs font-medium border"
                            style={{ backgroundColor: rule.color + '15', borderColor: rule.color + '40', color: rule.color }}>{kw}</span>
                        ))}
                        {rule.keywords.length > 6 && <span className="px-2 py-0.5 rounded-md text-xs text-slate-500">+{rule.keywords.length - 6}</span>}
                        {(rule.regex_patterns?.length || 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center gap-1">
                            <Code2 className="w-3 h-3" /> {rule.regex_patterns.length} regex
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rule Form Modal */}
        {showRuleForm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowRuleForm(false)}>
            <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-lg" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-5 border-b border-slate-700">
                <h3 className="text-lg font-semibold text-white">
                  {editingRule ? (t ? 'Kuralı Düzenle' : 'Edit Rule') : (t ? 'Yeni Kural Ekle' : 'Add New Rule')}
                </h3>
                <button onClick={() => setShowRuleForm(false)} className="p-1 hover:bg-slate-700 rounded-lg text-slate-400"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">{t ? 'Konu / Etiket' : 'Topic / Label'}</label>
                  <input value={ruleTopic} onChange={e => setRuleTopic(e.target.value)}
                    placeholder={t ? 'Örn: FRAUD, TAVIR, İLETİŞİM' : 'e.g. FRAUD, ATTITUDE, CONTACT'}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">{t ? 'Anahtar Kelimeler' : 'Keywords'}</label>
                  <textarea value={ruleKeywords} onChange={e => setRuleKeywords(e.target.value)} rows={4}
                    placeholder={t ? 'Her satır veya virgül ile ayırın' : 'Separate by comma or newline'}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none" />
                  <p className="text-xs text-slate-500 mt-1">{t ? 'Her kelimeyi virgülle veya alt alta yazarak ayırın.' : 'Separate keywords with commas or newlines.'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5 flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-cyan-400" />
                    {t ? 'Regex Desenleri (Opsiyonel)' : 'Regex Patterns (Optional)'}
                  </label>
                  <textarea value={ruleRegex} onChange={e => { setRuleRegex(e.target.value); setRegexError(''); }} rows={3}
                    placeholder={t ? 'Her satıra bir regex deseni yazın' : 'One regex pattern per line'}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-cyan-300 font-mono text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 resize-none" />
                  {regexError && <p className="text-xs text-red-400 mt-1">{regexError}</p>}
                  <div className="mt-2">
                    <p className="text-xs text-slate-500 mb-1.5">{t ? 'Hazır Desenler:' : 'Preset Patterns:'}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {([
                        { label: t ? 'Telefon (GSM)' : 'Phone (Mobile)', pattern: '(?:(?:\\+?90|0090|0)\\s*)?[5][0-9]{2}\\s*[0-9]{3}\\s*[0-9]{2}\\s*[0-9]{2}' },
                        { label: 'IBAN (TR)', pattern: 'TR\\s*[0-9]{2}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{2}' },
                        { label: 'E-posta', pattern: '[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}' },
                        { label: '@username', pattern: '@[a-zA-Z0-9._]{2,30}' },
                        { label: t ? 'Sabit Hat (2xx-4xx)' : 'Landline (2xx-4xx)', pattern: '(?:(?:\\+?90|0090|0)\\s*)?[2-4][0-9]{2}\\s*[0-9]{3}\\s*[0-9]{2}\\s*[0-9]{2}' },
                        { label: '0850', pattern: '(?:(?:\\+?90|0090|0)\\s*)?850\\s*[0-9]{3}\\s*[0-9]{2}\\s*[0-9]{2}' },
                        { label: t ? 'Yazıyla Telefon' : 'Spoken Phone', pattern: '(?:s[ıi]f[ıi]r\\s+)?(?:be[sş]|alt[ıi]|yedi|sekiz|dokuz)\\s+(?:y[üu]z\\s+)?(?:(?:s[ıi]f[ıi]r|bir|iki|[üu][çc]|d[öo]rt|be[sş]|alt[ıi]|yedi|sekiz|dokuz|on|yirmi|otuz|k[ıi]rk|elli|altm[ıi][sş]|yetmi[sş]|seksen|doksan|y[üu]z)\\s*){4,}' },
                      ]).map(preset => (
                        <button key={preset.label} type="button"
                          onClick={() => {
                            const current = ruleRegex.trim();
                            const lines = current ? current.split('\n') : [];
                            if (!lines.includes(preset.pattern)) {
                              setRuleRegex([...lines, preset.pattern].filter(Boolean).join('\n'));
                            }
                            setRegexError('');
                          }}
                          className="flex items-center gap-1 px-2 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 text-xs rounded-md transition-colors">
                          <Copy className="w-3 h-3" /> {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">{t ? 'Renk' : 'Color'}</label>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_COLORS.map(c => (
                      <button key={c} onClick={() => setRuleColor(c)}
                        className={`w-8 h-8 rounded-full border-2 transition-all ${ruleColor === c ? 'border-white scale-110' : 'border-transparent hover:border-slate-500'}`}
                        style={{ backgroundColor: c }} />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 p-5 border-t border-slate-700">
                <button onClick={() => setShowRuleForm(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">{t ? 'İptal' : 'Cancel'}</button>
                <button onClick={saveRule} disabled={!ruleTopic.trim() || savingRule}
                  className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors">
                  {savingRule ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {t ? 'Kaydet' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Data Input */}
        <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
          <h2 className="text-lg font-semibold text-white mb-4">{t ? 'Veri Girişi' : 'Data Input'}</h2>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div className={`relative rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
              excelData.length > 0 ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-slate-700 hover:border-slate-600 bg-slate-900/40'
            }`} onClick={() => fileInputRef.current?.click()}>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleFileUpload} className="hidden" />
              {excelData.length > 0 ? (
                <>
                  <FileText className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-emerald-400">{excelFileName}</p>
                  <p className="text-xs text-slate-400 mt-1">{excelData.length} {t ? 'satır yüklendi' : 'rows loaded'}</p>
                  <button onClick={e => { e.stopPropagation(); clearExcel(); }}
                    className="mt-3 px-3 py-1 text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg transition-colors">
                    {t ? 'Temizle' : 'Clear'}
                  </button>
                </>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-300">{t ? 'Excel Dosyası Yükle' : 'Upload Excel File'}</p>
                  <p className="text-xs text-slate-500 mt-1">{t ? 'CONTENT ve ANSWER kolonları gerekli' : 'Requires CONTENT and ANSWER columns'}</p>
                </>
              )}
            </div>
            <textarea value={inputText} onChange={e => { setInputText(e.target.value); if (excelData.length > 0) clearExcel(); }}
              rows={5} placeholder={t ? 'Metinleri buraya yapıştırın (her satır ayrı bir kayıt)...' : 'Paste texts here (each line is a separate record)...'}
              className="w-full min-h-[140px] px-4 py-3 bg-slate-900/60 border border-slate-700 rounded-xl text-white text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none" />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 flex-wrap">
            <button onClick={runKeywordLabeling} disabled={rules.length === 0 || (excelData.length === 0 && !inputText.trim())}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-medium rounded-xl transition-colors">
              <Search className="w-4 h-4" />
              {t ? '1. Anahtar Kelime Etiketle' : '1. Keyword Label'}
            </button>

            {results.length > 0 && (
              <>
                <button onClick={runLLMClassification} disabled={llmRunning}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-60 text-white font-medium rounded-xl transition-all shadow-lg shadow-violet-500/20">
                  {llmRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cpu className="w-4 h-4" />}
                  {llmRunning
                    ? `${t ? 'Sınıflandırılıyor' : 'Classifying'} ${llmProgress.done}/${llmProgress.total}`
                    : (t ? '2. LLM Sınıflandır' : '2. LLM Classify')}
                </button>

                <button onClick={runAIAnalysis} disabled={aiLoading}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-60 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-500/20">
                  {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                  {t ? '3. AI Analiz' : '3. AI Analysis'}
                </button>

                <button onClick={exportResults}
                  className="flex items-center gap-2 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium rounded-xl transition-colors">
                  <Download className="w-4 h-4" /> CSV
                </button>
                <button onClick={() => { setResults([]); setShowResults(false); setAiAnalysis(null); setLlmError(''); }}
                  className="flex items-center gap-2 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm rounded-xl transition-colors">
                  <RotateCcw className="w-4 h-4" /> {t ? 'Sıfırla' : 'Reset'}
                </button>
              </>
            )}
          </div>

          {/* LLM Progress Bar */}
          {llmRunning && llmProgress.total > 0 && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span>{t ? 'LLM sınıflandırma devam ediyor...' : 'LLM classification in progress...'}</span>
                <span>{Math.round((llmProgress.done / llmProgress.total) * 100)}%</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-violet-500 to-purple-500 rounded-full transition-all duration-500"
                  style={{ width: `${(llmProgress.done / llmProgress.total) * 100}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Errors */}
        {(llmError || aiError) && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-300">{t ? 'Hata' : 'Error'}</p>
              <p className="text-xs text-red-400/80 mt-1">{llmError || aiError}</p>
            </div>
          </div>
        )}

        {/* AI Analysis Dashboard */}
        {aiAnalysis && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-500/20"><Sparkles className="w-5 h-5 text-blue-400" /></div>
              <h2 className="text-lg font-bold text-white">{t ? 'AI Veri Analizi' : 'AI Data Analysis'}</h2>
            </div>
            <div className="flex gap-1 bg-slate-800/80 rounded-xl p-1 w-fit">
              {([
                { key: 'overview' as const, label: t ? 'Genel Bakış' : 'Overview', icon: BarChart3 },
                { key: 'categories' as const, label: t ? 'Kategoriler' : 'Categories', icon: Tags },
                { key: 'issues' as const, label: t ? 'Sorunlar' : 'Issues', icon: AlertCircle },
                { key: 'recommendations' as const, label: t ? 'Öneriler' : 'Recommendations', icon: Lightbulb },
              ]).map(tab => (
                <button key={tab.key} onClick={() => setActiveInsightTab(tab.key)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    activeInsightTab === tab.key ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                  }`}>
                  <tab.icon className="w-4 h-4" /><span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </div>
            {activeInsightTab === 'overview' && (
              <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2 bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-6">
                  <div className="flex items-center gap-2 mb-4"><MessageSquare className="w-5 h-5 text-blue-400" /><h3 className="font-semibold text-white">{t ? 'Genel Özet' : 'Summary'}</h3></div>
                  <p className="text-slate-300 text-sm leading-relaxed">{aiAnalysis.summary}</p>
                  {aiAnalysis.customerInsights?.length > 0 && (
                    <div className="mt-6 pt-5 border-t border-slate-700/50">
                      <div className="flex items-center gap-2 mb-3"><Lightbulb className="w-4 h-4 text-amber-400" /><h4 className="text-sm font-semibold text-white">{t ? 'Müşteri İçgörüleri' : 'Customer Insights'}</h4></div>
                      <div className="space-y-2">{aiAnalysis.customerInsights.map((ins, i) => (
                        <div key={i} className="flex items-start gap-2.5"><div className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 flex-shrink-0" /><p className="text-sm text-slate-300">{ins}</p></div>
                      ))}</div>
                    </div>
                  )}
                </div>
                <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-6">
                  <div className="flex items-center gap-2 mb-5"><TrendingUp className="w-5 h-5 text-cyan-400" /><h3 className="font-semibold text-white">{t ? 'Duygu Analizi' : 'Sentiment'}</h3></div>
                  <div className="text-center mb-6">
                    <div className={`inline-flex items-center gap-2 text-3xl font-bold ${sentimentColor(aiAnalysis.sentiment?.label || '')}`}>
                      {sentimentIcon(aiAnalysis.sentiment?.label || '')} {aiAnalysis.sentiment?.score ?? '-'}
                    </div>
                    <p className={`text-sm font-medium mt-1 ${sentimentColor(aiAnalysis.sentiment?.label || '')}`}>{aiAnalysis.sentiment?.label || '-'}</p>
                  </div>
                  {aiAnalysis.sentiment?.distribution && (
                    <div className="space-y-3">{Object.entries(aiAnalysis.sentiment.distribution).map(([key, val]) => {
                      const numVal = Number(val) || 0;
                      let barColor = 'bg-slate-500';
                      if (key.toLowerCase().includes('pozitif') || key.toLowerCase().includes('positive')) barColor = 'bg-emerald-500';
                      else if (key.toLowerCase().includes('negatif') || key.toLowerCase().includes('negative')) barColor = 'bg-red-500';
                      else barColor = 'bg-amber-500';
                      return (<div key={key}><div className="flex items-center justify-between text-xs mb-1"><span className="text-slate-400 capitalize">{key}</span><span className="text-white font-medium">{numVal}%</span></div><div className="h-2 bg-slate-700 rounded-full overflow-hidden"><div className={`h-full rounded-full transition-all duration-700 ${barColor}`} style={{ width: `${numVal}%` }} /></div></div>);
                    })}</div>
                  )}
                </div>
              </div>
            )}
            {activeInsightTab === 'categories' && aiAnalysis.categories?.length > 0 && (
              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-6">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{aiAnalysis.categories.map((cat, i) => {
                  const c = PRESET_COLORS[i % PRESET_COLORS.length];
                  return (<div key={i} className="bg-slate-900/60 rounded-xl border border-slate-700/40 p-4"><div className="flex items-center gap-2 mb-3"><div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c }} /><h4 className="text-sm font-semibold text-white truncate">{cat.name}</h4></div><div className="flex items-end justify-between"><div><p className="text-2xl font-bold text-white">{cat.count}</p><p className="text-xs text-slate-500">{t ? 'kayıt' : 'records'}</p></div><p className="text-lg font-semibold" style={{ color: c }}>{cat.percentage}%</p></div><div className="mt-3 h-1.5 bg-slate-700 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${cat.percentage}%`, backgroundColor: c }} /></div></div>);
                })}</div>
              </div>
            )}
            {activeInsightTab === 'issues' && aiAnalysis.topIssues?.length > 0 && (
              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-6">
                <div className="space-y-3">{aiAnalysis.topIssues.map((issue, i) => (
                  <div key={i} className="flex items-start gap-4 bg-slate-900/50 rounded-xl p-4 border border-slate-700/40">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-700/60 text-white font-bold text-sm flex-shrink-0">{i + 1}</div>
                    <div className="flex-1 min-w-0"><p className="text-sm font-medium text-white">{issue.issue}</p><div className="flex items-center gap-3 mt-2"><span className="text-xs text-slate-400">{t ? 'Sıklık' : 'Freq'}: <span className="text-white font-medium">{issue.frequency}</span></span><span className={`text-xs px-2 py-0.5 rounded-md border font-medium ${severityColor(issue.severity)}`}>{issue.severity}</span></div></div>
                  </div>
                ))}</div>
              </div>
            )}
            {activeInsightTab === 'recommendations' && aiAnalysis.recommendations?.length > 0 && (
              <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-6">
                <div className="grid sm:grid-cols-2 gap-3">{aiAnalysis.recommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-3 bg-gradient-to-br from-amber-500/5 to-orange-500/5 rounded-xl p-4 border border-amber-500/15">
                    <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 text-xs font-bold flex-shrink-0">{i + 1}</div>
                    <p className="text-sm text-slate-200 leading-relaxed">{rec}</p>
                  </div>
                ))}</div>
              </div>
            )}
          </div>
        )}

        {/* Results */}
        {showResults && results.length > 0 && (
          <div className="space-y-4">
            {/* Stats */}
            <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">{t ? 'Sınıflandırma Sonuçları' : 'Classification Results'}</h2>
                <div className="flex items-center gap-3 text-sm text-slate-400">
                  <span>{results.length} {t ? 'kayıt' : 'records'}</span>
                  {hasLlmResults && <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 text-xs font-medium">LLM</span>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mb-4">
                <button onClick={() => setFilterLabel('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    filterLabel === 'all' ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}>{t ? 'Tümü' : 'All'} ({results.length})</button>
                {labelStats.map(ls => (
                  <button key={ls.label} onClick={() => setFilterLabel(ls.label)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${filterLabel === ls.label ? 'ring-2 ring-white/30' : ''}`}
                    style={{ backgroundColor: ls.color + '25', color: ls.color }}>
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: ls.color }} />
                    {ls.label} ({ls.count})
                  </button>
                ))}
                <button onClick={() => setFilterLabel('unlabeled')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filterLabel === 'unlabeled' ? 'bg-slate-600 text-white' : 'bg-slate-700/50 text-slate-400 hover:bg-slate-600'}`}>
                  {t ? 'Etiket Yok' : 'No Label'} ({unlabeledCount})
                </button>
              </div>
              <div className="space-y-2">{labelStats.map(ls => {
                const pct = Math.round((ls.count / results.length) * 100);
                return (<div key={ls.label} className="flex items-center gap-3"><span className="text-xs text-slate-300 w-40 truncate">{ls.label}</span><div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: ls.color }} /></div><span className="text-xs text-slate-400 w-12 text-right">{pct}%</span></div>);
              })}</div>
            </div>

            {/* Results Table */}
            <div className="bg-slate-800/60 backdrop-blur rounded-2xl border border-slate-700/50 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-left px-4 py-3 text-slate-400 font-medium w-12">#</th>
                      <th className="text-left px-4 py-3 text-slate-400 font-medium">CONTENT</th>
                      <th className="text-left px-4 py-3 text-slate-400 font-medium">ANSWER</th>
                      <th className="text-left px-4 py-3 text-slate-400 font-medium">{t ? 'Etiketler' : 'Labels'}</th>
                      <th className="text-left px-4 py-3 text-slate-400 font-medium w-12"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResults.slice(0, 200).map(row => (
                      <>
                        <tr key={row.index} className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors">
                          <td className="px-4 py-3 text-slate-500">{row.row.record_index}</td>
                          <td className="px-4 py-3 text-slate-200 max-w-[280px]">
                            <p className="line-clamp-2 text-xs leading-relaxed">{row.row.CONTENT || <span className="text-slate-600 italic">-</span>}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-200 max-w-[280px]">
                            <p className="line-clamp-2 text-xs leading-relaxed">{row.row.ANSWER || <span className="text-slate-600 italic">-</span>}</p>
                          </td>
                          <td className="px-4 py-3">
                            {row.allLabels.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {row.allLabels.map((label, i) => {
                                  const rule = rules.find(r => r.topic === label);
                                  const color = rule?.color || '#6366F1';
                                  const isLlmOnly = !row.keywordLabels.some(kl => kl.topic === label);
                                  return (
                                    <span key={i} className="px-2 py-0.5 rounded-md text-xs font-medium whitespace-nowrap flex items-center gap-1"
                                      style={{ backgroundColor: color + '20', color, border: `1px solid ${color}40` }}>
                                      {isLlmOnly && <Cpu className="w-3 h-3" />}
                                      {label}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-slate-500 text-xs italic">{t ? 'Etiket Yok' : 'No Label'}</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {row.llmDetails.length > 0 && (
                              <button onClick={() => setExpandedRow(expandedRow === row.index ? null : row.index)}
                                className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors">
                                {expandedRow === row.index ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            )}
                          </td>
                        </tr>
                        {expandedRow === row.index && row.llmDetails.length > 0 && (
                          <tr key={`${row.index}-detail`} className="border-b border-slate-700/50">
                            <td colSpan={5} className="px-4 py-3 bg-slate-900/50">
                              <div className="space-y-2">
                                <p className="text-xs font-semibold text-slate-300 mb-2">{t ? 'LLM Tespit Detayları' : 'LLM Detection Details'}</p>
                                <div className="grid gap-2">
                                  {row.llmDetails.map((d, i) => (
                                    <div key={i} className="bg-slate-800/80 rounded-lg p-3 border border-slate-700/50 grid grid-cols-4 gap-3 text-xs">
                                      <div>
                                        <span className="text-slate-500 block mb-0.5">{t ? 'Etiket' : 'Label'}</span>
                                        <span className="text-white font-medium">{d.etiket}</span>
                                      </div>
                                      <div>
                                        <span className="text-slate-500 block mb-0.5">{t ? 'Kolon' : 'Column'}</span>
                                        <span className="text-cyan-400 font-medium">{d.kolon}</span>
                                      </div>
                                      <div>
                                        <span className="text-slate-500 block mb-0.5">{t ? 'Neden' : 'Reason'}</span>
                                        <span className="text-slate-300">{d.neden}</span>
                                      </div>
                                      <div>
                                        <span className="text-slate-500 block mb-0.5">{t ? 'Tespit Edilen İfade' : 'Detected Expression'}</span>
                                        <span className="text-amber-400 font-mono text-xs">{d.ifade}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredResults.length > 200 && (
                <div className="p-4 text-center text-sm text-slate-400 border-t border-slate-700">
                  {t ? `İlk 200 kayıt gösteriliyor. CSV indirin. (Toplam: ${filteredResults.length})` : `Showing first 200. Download CSV. (Total: ${filteredResults.length})`}
                </div>
              )}
              {filteredResults.length === 0 && (
                <div className="p-8 text-center">
                  <AlertCircle className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-slate-400 text-sm">{t ? 'Bu filtre için sonuç yok.' : 'No results for this filter.'}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
