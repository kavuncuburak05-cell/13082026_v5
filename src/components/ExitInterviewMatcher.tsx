import { useState, useMemo, Fragment } from 'react';
import { Upload, CheckCircle2, XCircle, Phone, Clock, FileSpreadsheet, Filter, Download, ChevronDown, ChevronUp, X, Search, BarChart3, PieChart as PieChartIcon, TrendingUp, Brain, MessageSquare } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import * as XLSX from 'xlsx';

interface CrmCall {
  id: string;
  agent_name: string;
  agent_name_override: string | null;
  phone_number: string | null;
  customer_number: string | null;
  start_time_unix_secs: number;
  call_duration_secs: number;
  status: string;
  call_type: string;
  direction: string;
  analysis: any;
  call_summary_title: string | null;
  call_summary_title_tr: string | null;
  transcript_summary: string | null;
  transcript_summary_tr: string | null;
}

interface MatchedRow {
  rowData: Record<string, any>;
  phone: string;
  call: CrmCall | null;
  matched: boolean;
}

interface ExitInterviewMatcherProps {
  calls: CrmCall[];
  language: string;
}

function normalizePhone(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/[\s\-\(\)\+\.]/g, '');
  if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = '9' + cleaned;
  }
  if (cleaned.length === 10 && !cleaned.startsWith('9')) {
    cleaned = '90' + cleaned;
  }
  return cleaned;
}

function formatDuration(secs: number): string {
  if (!secs || secs <= 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatDateTime(unix: number): string {
  if (!unix) return '-';
  return new Date(unix * 1000).toLocaleString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function getStructuredData(call: CrmCall): Record<string, any> {
  let analysis = call.analysis;
  if (!analysis) return {};
  if (typeof analysis === 'string') {
    try { analysis = JSON.parse(analysis); } catch { return {}; }
  }
  if (typeof analysis !== 'object' || Array.isArray(analysis)) return {};
  const sd = analysis.structuredData;
  if (sd && typeof sd === 'object' && Object.keys(sd).length > 0) return { ...sd };
  const rootFields: Record<string, any> = {};
  for (const [key, value] of Object.entries(analysis)) {
    if (key === 'structuredData') continue;
    if (value !== null && value !== undefined && value !== '') rootFields[key] = value;
  }
  return rootFields;
}

function detectPhoneColumn(headers: string[]): string | null {
  const phoneKeywords = ['mobile phone', 'telefon', 'phone', 'tel', 'gsm', 'cep', 'mobile', 'numara'];
  for (const h of headers) {
    const lower = h.toLowerCase().replace(/[_\-]/g, ' ').trim();
    if (phoneKeywords.some(k => lower.includes(k))) return h;
  }
  return null;
}

function detectGroupColumn(headers: string[]): string | null {
  const groupKeywords = ['department', 'departman', 'birim', 'bolum', 'lokasyon', 'location', 'unit', 'neden', 'reason'];
  for (const h of headers) {
    const lower = h.toLowerCase().replace(/[_\-]/g, ' ').trim();
    if (groupKeywords.some(k => lower.includes(k))) return h;
  }
  return null;
}

const CHART_COLORS = ['#0ea5e9', '#f97316', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#6366f1', '#84cc16'];
const PIE_COLORS = { matched: '#10b981', unmatched: '#ef4444' };

export default function ExitInterviewMatcher({ calls, language }: ExitInterviewMatcherProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawData, setRawData] = useState<Record<string, any>[]>([]);
  const [phoneColumn, setPhoneColumn] = useState<string | null>(null);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [matchStatusFilter, setMatchStatusFilter] = useState<'all' | 'matched' | 'unmatched'>('all');
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [searchText, setSearchText] = useState('');
  const [activeTab, setActiveTab] = useState<'table' | 'charts'>('table');

  const callPhoneMap = useMemo(() => {
    const map = new Map<string, CrmCall>();
    for (const call of calls) {
      const nums = [call.customer_number, call.phone_number].filter(Boolean);
      for (const num of nums) {
        const normalized = normalizePhone(num!);
        if (normalized && !map.has(normalized)) map.set(normalized, call);
      }
    }
    return map;
  }, [calls]);

  const matchedRows = useMemo((): MatchedRow[] => {
    if (!phoneColumn || rawData.length === 0) return [];
    return rawData.map(row => {
      const phoneVal = String(row[phoneColumn] || '').trim();
      const normalized = normalizePhone(phoneVal);
      const call = callPhoneMap.get(normalized) || null;
      return { rowData: row, phone: phoneVal, call, matched: !!call };
    }).filter(r => r.phone.length >= 7);
  }, [rawData, phoneColumn, callPhoneMap]);

  const columnUniqueValues = useMemo(() => {
    const result: Record<string, string[]> = {};
    for (const h of headers) {
      const values = new Set<string>();
      for (const row of rawData) {
        const val = String(row[h] || '').trim();
        if (val && val !== '0') values.add(val);
      }
      const sorted = Array.from(values).sort((a, b) => a.localeCompare(b, 'tr'));
      if (sorted.length <= 200) result[h] = sorted;
    }
    return result;
  }, [headers, rawData]);

  const filteredRows = useMemo(() => {
    let rows = matchedRows;
    if (matchStatusFilter === 'matched') rows = rows.filter(r => r.matched);
    if (matchStatusFilter === 'unmatched') rows = rows.filter(r => !r.matched);
    for (const [col, val] of Object.entries(columnFilters)) {
      if (val) rows = rows.filter(r => String(r.rowData[col] || '').trim() === val);
    }
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      rows = rows.filter(r => Object.values(r.rowData).some(v => String(v || '').toLowerCase().includes(q)));
    }
    return rows;
  }, [matchedRows, matchStatusFilter, columnFilters, searchText]);

  const stats = useMemo(() => {
    const total = matchedRows.length;
    const matched = matchedRows.filter(r => r.matched).length;
    const unmatched = total - matched;
    const rate = total > 0 ? Math.round((matched / total) * 100) : 0;
    const matchedCalls = matchedRows.filter(r => r.call);
    const avgDuration = matchedCalls.length > 0
      ? Math.round(matchedCalls.reduce((s, r) => s + (r.call?.call_duration_secs || 0), 0) / matchedCalls.length)
      : 0;
    const totalDuration = matchedCalls.reduce((s, r) => s + (r.call?.call_duration_secs || 0), 0);
    return { total, matched, unmatched, rate, avgDuration, totalDuration };
  }, [matchedRows]);

  const chartData = useMemo(() => {
    if (matchedRows.length === 0) return null;

    const pieData = [
      { name: language === 'tr' ? 'Arandi' : 'Called', value: stats.matched, color: PIE_COLORS.matched },
      { name: language === 'tr' ? 'Aranmadi' : 'Not Called', value: stats.unmatched, color: PIE_COLORS.unmatched },
    ];

    const groupCol = detectGroupColumn(headers);
    const groupBarData: { name: string; matched: number; unmatched: number }[] = [];
    if (groupCol) {
      const groups = new Map<string, { matched: number; unmatched: number }>();
      for (const row of matchedRows) {
        const g = String(row.rowData[groupCol] || '').trim() || '-';
        if (!groups.has(g)) groups.set(g, { matched: 0, unmatched: 0 });
        const entry = groups.get(g)!;
        if (row.matched) entry.matched++; else entry.unmatched++;
      }
      for (const [name, vals] of groups) {
        groupBarData.push({ name: name.length > 20 ? name.slice(0, 20) + '...' : name, ...vals });
      }
      groupBarData.sort((a, b) => (b.matched + b.unmatched) - (a.matched + a.unmatched));
    }

    const reasonCol = headers.find(h => {
      const lower = h.toLowerCase().replace(/[_\-]/g, ' ').trim();
      return lower.includes('neden') || lower.includes('reason') || lower.includes('ayril');
    });
    const reasonData: { name: string; count: number }[] = [];
    if (reasonCol) {
      const reasons = new Map<string, number>();
      for (const row of matchedRows) {
        const r = String(row.rowData[reasonCol] || '').trim();
        if (r) reasons.set(r, (reasons.get(r) || 0) + 1);
      }
      for (const [name, count] of reasons) {
        reasonData.push({ name: name.length > 25 ? name.slice(0, 25) + '...' : name, count });
      }
      reasonData.sort((a, b) => b.count - a.count);
    }

    const durationBuckets = [
      { name: '0-1 dk', min: 0, max: 60, count: 0 },
      { name: '1-3 dk', min: 60, max: 180, count: 0 },
      { name: '3-5 dk', min: 180, max: 300, count: 0 },
      { name: '5-10 dk', min: 300, max: 600, count: 0 },
      { name: '10+ dk', min: 600, max: Infinity, count: 0 },
    ];
    for (const row of matchedRows) {
      if (row.call) {
        const d = row.call.call_duration_secs || 0;
        const bucket = durationBuckets.find(b => d >= b.min && d < b.max);
        if (bucket) bucket.count++;
      }
    }

    // AI Analysis / CRM Structured Data aggregation
    const aiFieldDistributions: { fieldName: string; data: { name: string; count: number }[] }[] = [];
    const allStructuredFields = new Map<string, Map<string, number>>();

    for (const row of matchedRows) {
      if (!row.call) continue;
      const sd = getStructuredData(row.call);
      for (const [key, value] of Object.entries(sd)) {
        const val = String(value || '').trim();
        if (!val || val === '-' || val.length > 100) continue;
        if (!allStructuredFields.has(key)) allStructuredFields.set(key, new Map());
        const fieldMap = allStructuredFields.get(key)!;
        fieldMap.set(val, (fieldMap.get(val) || 0) + 1);
      }
    }

    for (const [fieldName, valueMap] of allStructuredFields) {
      if (valueMap.size < 2 || valueMap.size > 30) continue;
      const data = Array.from(valueMap.entries())
        .map(([name, count]) => ({ name: name.length > 30 ? name.slice(0, 30) + '...' : name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
      if (data.length >= 2) {
        aiFieldDistributions.push({ fieldName, data });
      }
    }

    // Summary text analysis - extract common keywords/themes
    const summaryThemes = new Map<string, number>();
    const themeKeywords = [
      'memnuniyet', 'maas', 'ucret', 'yonetim', 'kariyer', 'gelisim', 'calisma', 'ortam',
      'is-yasam', 'dengesi', 'takim', 'iletisim', 'motivasyon', 'baski', 'stres',
      'esnek', 'uzaktan', 'terfi', 'takdir', 'yan haklar', 'egitim', 'liderlik',
      'salary', 'management', 'career', 'growth', 'environment', 'balance', 'team',
      'communication', 'motivation', 'pressure', 'flexible', 'remote', 'promotion',
      'appreciation', 'benefits', 'training', 'leadership'
    ];
    for (const row of matchedRows) {
      if (!row.call) continue;
      const text = (row.call.transcript_summary_tr || row.call.transcript_summary || '').toLowerCase();
      if (!text) continue;
      for (const keyword of themeKeywords) {
        if (text.includes(keyword)) {
          summaryThemes.set(keyword, (summaryThemes.get(keyword) || 0) + 1);
        }
      }
    }
    const topThemes = Array.from(summaryThemes.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return {
      pieData,
      groupBarData,
      groupCol,
      reasonData,
      reasonCol,
      durationBuckets: durationBuckets.map(b => ({ name: b.name, count: b.count })),
      aiFieldDistributions,
      topThemes,
    };
  }, [matchedRows, stats, headers, language]);

  const activeFilterCount = Object.values(columnFilters).filter(Boolean).length + (matchStatusFilter !== 'all' ? 1 : 0);

  const displayHeaders = useMemo(() => {
    return headers.filter(h => h !== phoneColumn).slice(0, 5);
  }, [headers, phoneColumn]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setColumnFilters({});
    setMatchStatusFilter('all');
    setExpandedRow(null);
    setSearchText('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = evt.target?.result;
      const workbook = XLSX.read(data, { type: 'binary' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
      if (jsonData.length === 0) return;

      const hdrs = Object.keys(jsonData[0]);
      setHeaders(hdrs);
      setRawData(jsonData);

      const detectedPhone = detectPhoneColumn(hdrs);
      if (detectedPhone) {
        setPhoneColumn(detectedPhone);
        setShowColumnPicker(false);
      } else {
        setShowColumnPicker(true);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleColumnSelect = (col: string) => {
    setPhoneColumn(col);
    setShowColumnPicker(false);
  };

  const handleFilterChange = (col: string, val: string) => {
    setColumnFilters(prev => ({ ...prev, [col]: val }));
    setOpenDropdown(null);
  };

  const clearAllFilters = () => {
    setColumnFilters({});
    setMatchStatusFilter('all');
    setSearchText('');
  };

  const handleExportResults = () => {
    if (filteredRows.length === 0) return;
    const exportData = filteredRows.map(r => {
      const base: Record<string, any> = {};
      for (const h of headers) base[h] = r.rowData[h] || '';
      base[language === 'tr' ? 'Eslesti' : 'Matched'] = r.matched ? (language === 'tr' ? 'Evet' : 'Yes') : (language === 'tr' ? 'Hayir' : 'No');
      base[language === 'tr' ? 'Arama Tarihi' : 'Call Date'] = r.call ? formatDateTime(r.call.start_time_unix_secs) : '';
      base[language === 'tr' ? 'Arama Suresi (sn)' : 'Call Duration (sec)'] = r.call ? r.call.call_duration_secs : '';
      base[language === 'tr' ? 'Arama Durumu' : 'Call Status'] = r.call?.status || '';
      if (r.call) {
        const sd = getStructuredData(r.call);
        for (const [key, value] of Object.entries(sd)) {
          base[`CRM: ${key}`] = String(value || '');
        }
        const summary = language === 'tr'
          ? (r.call.transcript_summary_tr || r.call.transcript_summary)
          : (r.call.transcript_summary || r.call.transcript_summary_tr);
        if (summary) base[language === 'tr' ? 'Gorusme Ozeti' : 'Call Summary'] = summary;
      }
      return base;
    });
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, language === 'tr' ? 'Eslestirme' : 'Matching');

    if (chartData) {
      const summaryData = [
        { [language === 'tr' ? 'Metrik' : 'Metric']: language === 'tr' ? 'Toplam Kayit' : 'Total Records', [language === 'tr' ? 'Deger' : 'Value']: stats.total },
        { [language === 'tr' ? 'Metrik' : 'Metric']: language === 'tr' ? 'Eslesen (Arandi)' : 'Matched (Called)', [language === 'tr' ? 'Deger' : 'Value']: stats.matched },
        { [language === 'tr' ? 'Metrik' : 'Metric']: language === 'tr' ? 'Eslesmeyen (Aranmadi)' : 'Unmatched (Not Called)', [language === 'tr' ? 'Deger' : 'Value']: stats.unmatched },
        { [language === 'tr' ? 'Metrik' : 'Metric']: language === 'tr' ? 'Eslestirme Orani' : 'Match Rate', [language === 'tr' ? 'Deger' : 'Value']: `%${stats.rate}` },
        { [language === 'tr' ? 'Metrik' : 'Metric']: language === 'tr' ? 'Ort. Gorusme Suresi' : 'Avg Call Duration', [language === 'tr' ? 'Deger' : 'Value']: formatDuration(stats.avgDuration) },
        { [language === 'tr' ? 'Metrik' : 'Metric']: language === 'tr' ? 'Toplam Gorusme Suresi' : 'Total Call Duration', [language === 'tr' ? 'Deger' : 'Value']: formatDuration(stats.totalDuration) },
      ];
      const wsSummary = XLSX.utils.json_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(wb, wsSummary, language === 'tr' ? 'Ozet' : 'Summary');

      if (chartData.groupBarData.length > 0) {
        const groupExport = chartData.groupBarData.map(g => ({
          [chartData.groupCol || 'Group']: g.name,
          [language === 'tr' ? 'Arandi' : 'Called']: g.matched,
          [language === 'tr' ? 'Aranmadi' : 'Not Called']: g.unmatched,
          [language === 'tr' ? 'Toplam' : 'Total']: g.matched + g.unmatched,
          [language === 'tr' ? 'Oran' : 'Rate']: g.matched + g.unmatched > 0
            ? `%${Math.round((g.matched / (g.matched + g.unmatched)) * 100)}`
            : '%0',
        }));
        const wsGroup = XLSX.utils.json_to_sheet(groupExport);
        XLSX.utils.book_append_sheet(wb, wsGroup, chartData.groupCol?.slice(0, 28) || 'Groups');
      }

      if (chartData.reasonData.length > 0) {
        const reasonExport = chartData.reasonData.map(r => ({
          [chartData.reasonCol || 'Reason']: r.name,
          [language === 'tr' ? 'Sayi' : 'Count']: r.count,
        }));
        const wsReason = XLSX.utils.json_to_sheet(reasonExport);
        XLSX.utils.book_append_sheet(wb, wsReason, language === 'tr' ? 'Nedenler' : 'Reasons');
      }
    }

    XLSX.writeFile(wb, `eslestirme_raporu_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-visible shadow-sm">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-100 bg-gradient-to-r from-orange-50 to-amber-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-orange-100 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4 text-orange-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                {language === 'tr' ? 'Calisan Listesi Eslestirme' : 'Employee List Matching'}
              </h3>
              <p className="text-[10px] text-slate-500">
                {language === 'tr' ? 'Excel yukleyerek aranan/aranmayan numaralari filtreleyip gorun' : 'Upload Excel to filter and view called/uncalled numbers'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {matchedRows.length > 0 && (
              <>
                <div className="flex bg-slate-100 rounded-lg p-0.5">
                  <button onClick={() => setActiveTab('table')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[10px] font-medium transition-all ${
                      activeTab === 'table' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
                    }`}>
                    <Filter className="w-3 h-3" />
                    {language === 'tr' ? 'Tablo' : 'Table'}
                  </button>
                  <button onClick={() => setActiveTab('charts')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[10px] font-medium transition-all ${
                      activeTab === 'charts' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
                    }`}>
                    <BarChart3 className="w-3 h-3" />
                    {language === 'tr' ? 'Grafikler' : 'Charts'}
                  </button>
                </div>
                <button onClick={handleExportResults}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-medium hover:bg-orange-700 transition-colors">
                  <Download className="w-3 h-3" />
                  {language === 'tr' ? 'Rapor Indir' : 'Export Report'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="p-4">
        {/* Upload Area */}
        {rawData.length === 0 && !showColumnPicker && (
          <label className="flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-orange-200 rounded-xl cursor-pointer hover:border-orange-400 hover:bg-orange-50/30 transition-all group">
            <Upload className="w-9 h-9 text-orange-300 group-hover:text-orange-500 transition-colors mb-2" />
            <span className="text-xs font-medium text-slate-600">
              {language === 'tr' ? 'Excel / CSV dosyasi yukleyin' : 'Upload Excel / CSV file'}
            </span>
            <span className="text-[10px] text-slate-400 mt-1">
              {language === 'tr' ? 'Telefon numarasi iceren calisan listesi' : 'Employee list with phone numbers'}
            </span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
          </label>
        )}

        {/* Column Picker */}
        {showColumnPicker && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-xs font-medium text-amber-800 mb-3">
              {language === 'tr' ? 'Telefon numarasi sutununu secin:' : 'Select the phone number column:'}
            </p>
            <div className="flex flex-wrap gap-2">
              {headers.map(h => (
                <button key={h} onClick={() => handleColumnSelect(h)}
                  className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-[11px] font-medium text-amber-800 hover:bg-amber-100 transition-colors">
                  {h}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {matchedRows.length > 0 && (
          <>
            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
              <StatCard value={stats.total} label={language === 'tr' ? 'Toplam' : 'Total'} bg="bg-slate-50" color="text-slate-800" />
              <StatCard value={stats.matched} label={language === 'tr' ? 'Arandi' : 'Called'} bg="bg-emerald-50" color="text-emerald-700" />
              <StatCard value={stats.unmatched} label={language === 'tr' ? 'Aranmadi' : 'Not Called'} bg="bg-red-50" color="text-red-700" />
              <StatCard value={`%${stats.rate}`} label={language === 'tr' ? 'Eslestirme' : 'Match Rate'} bg="bg-sky-50" color="text-sky-700" />
              <StatCard value={formatDuration(stats.avgDuration)} label={language === 'tr' ? 'Ort. Sure' : 'Avg Duration'} bg="bg-amber-50" color="text-amber-700" />
              <StatCard value={formatDuration(stats.totalDuration)} label={language === 'tr' ? 'Toplam Sure' : 'Total Duration'} bg="bg-violet-50" color="text-violet-700" />
            </div>

            {/* Charts Tab */}
            {activeTab === 'charts' && chartData && (
              <AnalyticsCharts chartData={chartData} language={language} stats={stats} />
            )}

            {/* Table Tab */}
            {activeTab === 'table' && (
              <>
                {/* Filter Section */}
                <FilterBar
                  headers={headers}
                  phoneColumn={phoneColumn}
                  columnUniqueValues={columnUniqueValues}
                  columnFilters={columnFilters}
                  matchStatusFilter={matchStatusFilter}
                  openDropdown={openDropdown}
                  searchText={searchText}
                  activeFilterCount={activeFilterCount}
                  fileName={fileName}
                  language={language}
                  stats={stats}
                  onMatchStatusChange={setMatchStatusFilter}
                  onFilterChange={handleFilterChange}
                  onOpenDropdown={setOpenDropdown}
                  onSearchChange={setSearchText}
                  onClearAll={clearAllFilters}
                  onFileUpload={handleFileUpload}
                />

                <div className="flex items-center justify-between mb-2 mt-3">
                  <p className="text-[10px] text-slate-500">
                    {language === 'tr' ? `${filteredRows.length} kayit gosteriliyor` : `Showing ${filteredRows.length} records`}
                  </p>
                </div>

                {/* Records Table */}
                <RecordsTable
                  filteredRows={filteredRows}
                  displayHeaders={displayHeaders}
                  headers={headers}
                  phoneColumn={phoneColumn}
                  expandedRow={expandedRow}
                  language={language}
                  onExpandRow={setExpandedRow}
                />
              </>
            )}
          </>
        )}
      </div>

      {openDropdown && (
        <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
      )}
    </div>
  );
}

function StatCard({ value, label, bg, color }: { value: string | number; label: string; bg: string; color: string }) {
  return (
    <div className={`${bg} rounded-lg px-3 py-2.5 text-center`}>
      <p className={`text-lg font-bold ${color}`}>{value}</p>
      <p className="text-[9px] text-slate-500 uppercase tracking-wide">{label}</p>
    </div>
  );
}

function AnalyticsCharts({ chartData, language, stats }: {
  chartData: {
    pieData: { name: string; value: number; color: string }[];
    groupBarData: { name: string; matched: number; unmatched: number }[];
    groupCol: string | null;
    reasonData: { name: string; count: number }[];
    reasonCol: string | undefined;
    durationBuckets: { name: string; count: number }[];
    aiFieldDistributions: { fieldName: string; data: { name: string; count: number }[] }[];
    topThemes: { name: string; count: number }[];
  };
  language: string;
  stats: { total: number; matched: number; unmatched: number; rate: number };
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
      {/* Pie Chart - Match Rate */}
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-2 mb-3">
          <PieChartIcon className="w-4 h-4 text-slate-500" />
          <h4 className="text-xs font-semibold text-slate-700">
            {language === 'tr' ? 'Eslestirme Orani' : 'Match Rate'}
          </h4>
        </div>
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.pieData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={4}
                dataKey="value"
                stroke="none"
              >
                {chartData.pieData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                formatter={(value: number) => [value, '']}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex justify-center gap-4 mt-2">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-[10px] text-slate-600">{language === 'tr' ? 'Arandi' : 'Called'} ({stats.matched})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span className="text-[10px] text-slate-600">{language === 'tr' ? 'Aranmadi' : 'Not Called'} ({stats.unmatched})</span>
          </div>
        </div>
      </div>

      {/* Duration Distribution */}
      {chartData.durationBuckets.some(b => b.count > 0) && (
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-slate-500" />
            <h4 className="text-xs font-semibold text-slate-700">
              {language === 'tr' ? 'Gorusme Suresi Dagilimi' : 'Call Duration Distribution'}
            </h4>
          </div>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.durationBuckets} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                <Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} name={language === 'tr' ? 'Gorusme' : 'Calls'} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Group Breakdown */}
      {chartData.groupBarData.length > 0 && (
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 lg:col-span-2">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-slate-500" />
            <h4 className="text-xs font-semibold text-slate-700">
              {chartData.groupCol || (language === 'tr' ? 'Grup' : 'Group')} {language === 'tr' ? 'Bazinda Dagilim' : 'Breakdown'}
            </h4>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.groupBarData.slice(0, 12)} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 9, fill: '#64748b' }} width={120} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                <Bar dataKey="matched" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} name={language === 'tr' ? 'Arandi' : 'Called'} />
                <Bar dataKey="unmatched" stackId="a" fill="#ef4444" radius={[0, 4, 4, 0]} name={language === 'tr' ? 'Aranmadi' : 'Not Called'} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 mt-2">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-[10px] text-slate-600">{language === 'tr' ? 'Arandi' : 'Called'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span className="text-[10px] text-slate-600">{language === 'tr' ? 'Aranmadi' : 'Not Called'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Reason Breakdown */}
      {chartData.reasonData.length > 0 && (
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 lg:col-span-2">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-slate-500" />
            <h4 className="text-xs font-semibold text-slate-700">
              {chartData.reasonCol || (language === 'tr' ? 'Ayrilma Nedeni' : 'Exit Reason')}
            </h4>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.reasonData.slice(0, 10)} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#64748b' }} interval={0} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} name={language === 'tr' ? 'Sayi' : 'Count'}>
                  {chartData.reasonData.slice(0, 10).map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* AI Analysis Section Header */}
      {(chartData.aiFieldDistributions.length > 0 || chartData.topThemes.length > 0) && (
        <div className="lg:col-span-2 pt-2">
          <div className="flex items-center gap-2 px-1 mb-1">
            <Brain className="w-4 h-4 text-indigo-500" />
            <h4 className="text-xs font-bold text-slate-800">
              {language === 'tr' ? 'AI Analiz Sonuclari' : 'AI Analysis Results'}
            </h4>
            <span className="text-[9px] text-slate-400 ml-1">
              {language === 'tr' ? '(Gorusmelerden elde edilen veriler)' : '(Data extracted from conversations)'}
            </span>
          </div>
        </div>
      )}

      {/* Conversation Themes Radar */}
      {chartData.topThemes.length >= 3 && (
        <div className="bg-gradient-to-br from-indigo-50 to-sky-50 rounded-xl border border-indigo-100 p-4">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquare className="w-4 h-4 text-indigo-500" />
            <h4 className="text-xs font-semibold text-slate-700">
              {language === 'tr' ? 'Gorusme Temalari' : 'Conversation Themes'}
            </h4>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={chartData.topThemes} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid stroke="#c7d2fe" />
                <PolarAngleAxis dataKey="name" tick={{ fontSize: 9, fill: '#4338ca' }} />
                <PolarRadiusAxis tick={{ fontSize: 8, fill: '#64748b' }} />
                <Radar name={language === 'tr' ? 'Frekans' : 'Frequency'} dataKey="count" stroke="#6366f1" fill="#6366f1" fillOpacity={0.3} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e0e7ff' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Top Themes as bar chart if less than 3 items for radar */}
      {chartData.topThemes.length > 0 && chartData.topThemes.length < 3 && (
        <div className="bg-gradient-to-br from-indigo-50 to-sky-50 rounded-xl border border-indigo-100 p-4">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquare className="w-4 h-4 text-indigo-500" />
            <h4 className="text-xs font-semibold text-slate-700">
              {language === 'tr' ? 'Gorusme Temalari' : 'Conversation Themes'}
            </h4>
          </div>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.topThemes} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#c7d2fe" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#4338ca' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e0e7ff' }} />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name={language === 'tr' ? 'Frekans' : 'Frequency'} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* AI Structured Data Fields - dynamic charts */}
      {chartData.aiFieldDistributions.map((field, fieldIdx) => {
        const isPie = field.data.length <= 5;
        const fieldColors = ['#0ea5e9', '#f97316', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#6366f1', '#84cc16'];
        return (
          <div key={field.fieldName} className={`bg-gradient-to-br from-slate-50 to-white rounded-xl border border-slate-200 p-4 ${
            !isPie && field.data.length > 5 ? 'lg:col-span-2' : ''
          }`}>
            <div className="flex items-center gap-2 mb-3">
              <Brain className="w-4 h-4 text-sky-500" />
              <h4 className="text-xs font-semibold text-slate-700 capitalize">
                {field.fieldName.replace(/_/g, ' ')}
              </h4>
              <span className="text-[9px] px-1.5 py-0.5 bg-sky-100 text-sky-600 rounded font-medium">AI</span>
            </div>
            <div className={isPie ? 'h-[200px]' : 'h-[200px]'}>
              <ResponsiveContainer width="100%" height="100%">
                {isPie ? (
                  <PieChart>
                    <Pie
                      data={field.data}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={3}
                      dataKey="count"
                      stroke="none"
                    >
                      {field.data.map((_, i) => (
                        <Cell key={i} fill={fieldColors[i % fieldColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                      formatter={(value: number, _: string, entry: any) => [value, entry.payload.name]}
                    />
                  </PieChart>
                ) : (
                  <BarChart data={field.data} layout="vertical" margin={{ top: 5, right: 15, left: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 9, fill: '#64748b' }} width={110} />
                    <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} name={language === 'tr' ? 'Sayi' : 'Count'}>
                      {field.data.map((_, i) => (
                        <Cell key={i} fill={fieldColors[(fieldIdx + i) % fieldColors.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
            {isPie && (
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-2">
                {field.data.map((item, i) => (
                  <div key={item.name} className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: fieldColors[i % fieldColors.length] }} />
                    <span className="text-[9px] text-slate-600">{item.name} ({item.count})</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function FilterBar({
  headers, phoneColumn, columnUniqueValues, columnFilters, matchStatusFilter,
  openDropdown, searchText, activeFilterCount, fileName, language, stats,
  onMatchStatusChange, onFilterChange, onOpenDropdown, onSearchChange, onClearAll, onFileUpload,
}: {
  headers: string[];
  phoneColumn: string | null;
  columnUniqueValues: Record<string, string[]>;
  columnFilters: Record<string, string>;
  matchStatusFilter: 'all' | 'matched' | 'unmatched';
  openDropdown: string | null;
  searchText: string;
  activeFilterCount: number;
  fileName: string | null;
  language: string;
  stats: { total: number; matched: number; unmatched: number };
  onMatchStatusChange: (v: 'all' | 'matched' | 'unmatched') => void;
  onFilterChange: (col: string, val: string) => void;
  onOpenDropdown: (col: string | null) => void;
  onSearchChange: (v: string) => void;
  onClearAll: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="bg-slate-50 rounded-xl border border-slate-200 p-3">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-[11px] font-semibold text-slate-700">
            {language === 'tr' ? 'Filtreler' : 'Filters'}
          </span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded text-[9px] font-bold">
              {activeFilterCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {activeFilterCount > 0 && (
            <button onClick={onClearAll}
              className="text-[10px] text-red-500 hover:text-red-700 font-medium flex items-center gap-0.5">
              <X className="w-3 h-3" />
              {language === 'tr' ? 'Temizle' : 'Clear'}
            </button>
          )}
          <span className="text-[10px] text-slate-400">{fileName}</span>
          <label className="text-[10px] text-orange-600 font-medium cursor-pointer hover:underline">
            {language === 'tr' ? 'Degistir' : 'Change'}
            <input type="file" accept=".xlsx,.xls,.csv" onChange={onFileUpload} className="hidden" />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-2.5">
        <span className="text-[10px] text-slate-500 min-w-[50px]">{language === 'tr' ? 'Durum:' : 'Status:'}</span>
        <div className="flex bg-white rounded-lg border border-slate-200 p-0.5">
          {([
            { key: 'all' as const, label: language === 'tr' ? 'Hepsi' : 'All', count: stats.total },
            { key: 'matched' as const, label: language === 'tr' ? 'Arandi' : 'Called', count: stats.matched },
            { key: 'unmatched' as const, label: language === 'tr' ? 'Aranmadi' : 'Not Called', count: stats.unmatched },
          ]).map(f => (
            <button key={f.key} onClick={() => onMatchStatusChange(f.key)}
              className={`px-2.5 py-1 rounded-md text-[10px] font-medium transition-all ${
                matchStatusFilter === f.key
                  ? 'bg-orange-50 text-orange-700 border border-orange-200'
                  : 'text-slate-500 hover:text-slate-700'
              }`}>
              {f.label} ({f.count})
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {headers.filter(h => h !== phoneColumn && columnUniqueValues[h] && columnUniqueValues[h].length > 1).map(header => (
          <div key={header} className="relative">
            <button
              onClick={() => onOpenDropdown(openDropdown === header ? null : header)}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[10px] font-medium transition-all ${
                columnFilters[header]
                  ? 'bg-orange-50 border-orange-300 text-orange-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {header}
              {columnFilters[header] && (
                <span className="max-w-[70px] truncate text-[9px] opacity-80">: {columnFilters[header]}</span>
              )}
              <ChevronDown className="w-3 h-3 ml-0.5 flex-shrink-0" />
            </button>

            {openDropdown === header && (
              <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-lg min-w-[180px] max-w-[280px] max-h-[240px] overflow-hidden">
                <div className="p-1.5 border-b border-slate-100">
                  <button onClick={() => onFilterChange(header, '')}
                    className="w-full text-left px-2 py-1 rounded text-[10px] text-slate-400 hover:bg-slate-50">
                    {language === 'tr' ? '-- Hepsi --' : '-- All --'}
                  </button>
                </div>
                <div className="overflow-y-auto max-h-[190px] p-1">
                  {columnUniqueValues[header]?.map(val => (
                    <button key={val} onClick={() => onFilterChange(header, val)}
                      className={`w-full text-left px-2 py-1.5 rounded text-[10px] truncate transition-colors ${
                        columnFilters[header] === val
                          ? 'bg-orange-50 text-orange-700 font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}>
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-2.5 relative">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchText}
          onChange={e => onSearchChange(e.target.value)}
          placeholder={language === 'tr' ? 'Arama...' : 'Search...'}
          className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-300 focus:border-orange-300"
        />
      </div>
    </div>
  );
}

function RecordsTable({
  filteredRows, displayHeaders, headers, phoneColumn, expandedRow, language, onExpandRow,
}: {
  filteredRows: MatchedRow[];
  displayHeaders: string[];
  headers: string[];
  phoneColumn: string | null;
  expandedRow: number | null;
  language: string;
  onExpandRow: (idx: number | null) => void;
}) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <div className="max-h-[450px] overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 sticky top-0 z-10">
            <tr>
              <th className="text-left px-3 py-2.5 text-slate-500 font-medium whitespace-nowrap">
                {language === 'tr' ? 'Durum' : 'Status'}
              </th>
              <th className="text-left px-3 py-2.5 text-slate-500 font-medium whitespace-nowrap">
                {phoneColumn || 'Phone'}
              </th>
              {displayHeaders.map(h => (
                <th key={h} className="text-left px-3 py-2.5 text-slate-500 font-medium whitespace-nowrap truncate max-w-[140px]">
                  {h}
                </th>
              ))}
              <th className="text-left px-3 py-2.5 text-slate-500 font-medium whitespace-nowrap">
                {language === 'tr' ? 'Arama' : 'Call'}
              </th>
              <th className="w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.map((record, idx) => {
              const isExpanded = expandedRow === idx;
              return (
                <Fragment key={idx}>
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-3 py-2">
                      {record.matched ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-medium whitespace-nowrap">
                          <CheckCircle2 className="w-3 h-3" />
                          {language === 'tr' ? 'Arandi' : 'Called'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-600 text-[10px] font-medium whitespace-nowrap">
                          <XCircle className="w-3 h-3" />
                          {language === 'tr' ? 'Aranmadi' : 'Not Called'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-1 text-slate-700 font-mono text-[11px] whitespace-nowrap">
                        <Phone className="w-3 h-3 text-slate-400 flex-shrink-0" />
                        {record.phone}
                      </span>
                    </td>
                    {displayHeaders.map(h => (
                      <td key={h} className="px-3 py-2 text-slate-600 truncate max-w-[140px]" title={String(record.rowData[h] || '')}>
                        {String(record.rowData[h] || '-')}
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      {record.call ? (
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <span className="text-slate-600 text-[10px]">{formatDateTime(record.call.start_time_unix_secs)}</span>
                          <span className="inline-flex items-center gap-0.5 text-slate-500 text-[10px]">
                            <Clock className="w-3 h-3" />
                            {formatDuration(record.call.call_duration_secs)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="px-1 py-2">
                      {record.call && (
                        <button onClick={() => onExpandRow(isExpanded ? null : idx)}
                          className="p-1 rounded hover:bg-slate-100 transition-colors">
                          {isExpanded
                            ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                            : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                        </button>
                      )}
                    </td>
                  </tr>
                  {isExpanded && record.call && (
                    <tr>
                      <td colSpan={displayHeaders.length + 4} className="px-3 py-3 bg-slate-50 border-t border-slate-100">
                        <ExpandedCallDetail call={record.call} language={language} rowData={record.rowData} headers={headers} phoneColumn={phoneColumn} displayHeaders={displayHeaders} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {filteredRows.length === 0 && (
          <div className="text-center py-8 text-slate-400 text-xs">
            {language === 'tr' ? 'Bu filtrelere uygun kayit bulunamadi' : 'No records match these filters'}
          </div>
        )}
      </div>
    </div>
  );
}

function ExpandedCallDetail({ call, language, rowData, headers, phoneColumn, displayHeaders }: {
  call: CrmCall;
  language: string;
  rowData: Record<string, any>;
  headers: string[];
  phoneColumn: string | null;
  displayHeaders: string[];
}) {
  const sd = getStructuredData(call);
  const summaryText = language === 'tr'
    ? (call.transcript_summary_tr || call.transcript_summary)
    : (call.transcript_summary || call.transcript_summary_tr);

  const extraHeaders = headers.filter(h => h !== phoneColumn && !displayHeaders.includes(h));

  return (
    <div className="space-y-3">
      {extraHeaders.length > 0 && (
        <div>
          <p className="text-[10px] font-medium text-slate-500 uppercase mb-1.5">
            {language === 'tr' ? 'Diger Bilgiler' : 'Other Info'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {extraHeaders.map(h => {
              const val = String(rowData[h] || '').trim();
              if (!val || val === '0') return null;
              return (
                <div key={h} className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-100">
                  <span className="text-[9px] text-slate-400 uppercase block truncate">{h}</span>
                  <span className="text-[11px] text-slate-700 font-medium truncate block">{val}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {summaryText && (
        <div>
          <p className="text-[10px] font-medium text-slate-500 uppercase mb-0.5">{language === 'tr' ? 'Ozet' : 'Summary'}</p>
          <p className="text-[11px] text-slate-700 leading-relaxed">{summaryText}</p>
        </div>
      )}

      {Object.keys(sd).length > 0 && (
        <div>
          <p className="text-[10px] font-medium text-slate-500 uppercase mb-1">{language === 'tr' ? 'CRM Verileri' : 'CRM Data'}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {Object.entries(sd).map(([key, value]) => (
              <div key={key} className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-100">
                <span className="text-[9px] text-slate-400 uppercase block">{key.replace(/_/g, ' ')}</span>
                <span className="text-[11px] text-slate-700 font-medium">{String(value || '-')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
