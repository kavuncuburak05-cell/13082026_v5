import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { Settings, Plus, Save, History, X, CheckCircle2, Loader2, Pencil, Trash2 } from 'lucide-react';
import { mockKPIDefinitions, mockScaleConfigs, mockPremiumScales, mockAttendanceMultipliers } from './mockData';
import type { KPIDefinition, ScaleConfig, PremiumScale, AttendanceMultiplier } from './types';

type Tab = 'kpi' | 'scale' | 'premium' | 'attendance';

export default function KPISettings() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [activeTab, setActiveTab] = useState<Tab>('kpi');

  // KPI state
  const [kpiList, setKpiList] = useState<KPIDefinition[]>(mockKPIDefinitions);
  const [showAddKPIModal, setShowAddKPIModal] = useState(false);
  const [editKPI, setEditKPI] = useState<KPIDefinition | null>(null);
  const [newKPI, setNewKPI] = useState({ code: '', name: '', weight: '', teamType: 'All' });

  // Scale state
  const [scaleList, setScaleList] = useState<ScaleConfig[]>(mockScaleConfigs);
  const [showAddScaleModal, setShowAddScaleModal] = useState(false);
  const [editScale, setEditScale] = useState<ScaleConfig | null>(null);
  const [newScale, setNewScale] = useState({ kpiCode: '', minValue: '', maxValue: '', score: '', description: '' });

  // Premium state
  const [premiumList, setPremiumList] = useState<PremiumScale[]>(mockPremiumScales);
  const [showAddPremiumModal, setShowAddPremiumModal] = useState(false);
  const [editPremium, setEditPremium] = useState<PremiumScale | null>(null);
  const [newPremium, setNewPremium] = useState({ minScore: '', maxScore: '', premiumAmount: '', bandName: '' });

  // Attendance state
  const [attendanceList, setAttendanceList] = useState<AttendanceMultiplier[]>(mockAttendanceMultipliers);
  const [showAddAttendanceModal, setShowAddAttendanceModal] = useState(false);
  const [editAttendance, setEditAttendance] = useState<AttendanceMultiplier | null>(null);
  const [newAttendance, setNewAttendance] = useState({ minRatio: '', maxRatio: '', multiplier: '' });

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<{ type: Tab; id: string; label: string } | null>(null);

  // Shared modals
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setShowSaveModal(true);
    setSaving(true);
    setSaved(false);
    setTimeout(() => { setSaving(false); setSaved(true); }, 1500);
  };

  // KPI CRUD
  const handleAddKPI = () => {
    if (!newKPI.code || !newKPI.name || !newKPI.weight) return;
    const kpi: KPIDefinition = { id: `K${Date.now()}`, code: newKPI.code.toUpperCase(), name: newKPI.name, weight: parseInt(newKPI.weight), active: true, teamType: newKPI.teamType };
    setKpiList([...kpiList, kpi]);
    setNewKPI({ code: '', name: '', weight: '', teamType: 'All' });
    setShowAddKPIModal(false);
  };
  const handleEditKPI = () => {
    if (!editKPI) return;
    setKpiList(kpiList.map(k => k.id === editKPI.id ? editKPI : k));
    setEditKPI(null);
  };

  // Scale CRUD
  const handleAddScale = () => {
    if (!newScale.kpiCode || !newScale.minValue || !newScale.maxValue || !newScale.score) return;
    const s: ScaleConfig = { id: `SC${Date.now()}`, kpiCode: newScale.kpiCode.toUpperCase(), minValue: parseFloat(newScale.minValue), maxValue: parseFloat(newScale.maxValue), score: parseFloat(newScale.score), description: newScale.description };
    setScaleList([...scaleList, s]);
    setNewScale({ kpiCode: '', minValue: '', maxValue: '', score: '', description: '' });
    setShowAddScaleModal(false);
  };
  const handleEditScale = () => {
    if (!editScale) return;
    setScaleList(scaleList.map(s => s.id === editScale.id ? editScale : s));
    setEditScale(null);
  };

  // Premium CRUD
  const handleAddPremium = () => {
    if (!newPremium.minScore || !newPremium.maxScore || !newPremium.premiumAmount || !newPremium.bandName) return;
    const p: PremiumScale = { id: `PS${Date.now()}`, minScore: parseFloat(newPremium.minScore), maxScore: parseFloat(newPremium.maxScore), premiumAmount: parseInt(newPremium.premiumAmount), bandName: newPremium.bandName };
    setPremiumList([...premiumList, p]);
    setNewPremium({ minScore: '', maxScore: '', premiumAmount: '', bandName: '' });
    setShowAddPremiumModal(false);
  };
  const handleEditPremium = () => {
    if (!editPremium) return;
    setPremiumList(premiumList.map(p => p.id === editPremium.id ? editPremium : p));
    setEditPremium(null);
  };

  // Attendance CRUD
  const handleAddAttendance = () => {
    if (!newAttendance.minRatio || !newAttendance.maxRatio || !newAttendance.multiplier) return;
    const am: AttendanceMultiplier = { id: `AM${Date.now()}`, minRatio: parseFloat(newAttendance.minRatio), maxRatio: parseFloat(newAttendance.maxRatio), multiplier: parseFloat(newAttendance.multiplier) };
    setAttendanceList([...attendanceList, am]);
    setNewAttendance({ minRatio: '', maxRatio: '', multiplier: '' });
    setShowAddAttendanceModal(false);
  };
  const handleEditAttendance = () => {
    if (!editAttendance) return;
    setAttendanceList(attendanceList.map(a => a.id === editAttendance.id ? editAttendance : a));
    setEditAttendance(null);
  };

  // Delete handler
  const handleDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'kpi') setKpiList(kpiList.filter(k => k.id !== deleteTarget.id));
    if (deleteTarget.type === 'scale') setScaleList(scaleList.filter(s => s.id !== deleteTarget.id));
    if (deleteTarget.type === 'premium') setPremiumList(premiumList.filter(p => p.id !== deleteTarget.id));
    if (deleteTarget.type === 'attendance') setAttendanceList(attendanceList.filter(a => a.id !== deleteTarget.id));
    setDeleteTarget(null);
  };

  const versions = [
    { version: 'v2.1', date: '2026-05-15 11:00', author: 'Admin', changes: 'TBO scale range updated: min 85 -> 88' },
    { version: 'v2.0', date: '2026-04-01 09:00', author: 'Admin', changes: 'Added SL KPI, adjusted weights' },
    { version: 'v1.5', date: '2026-03-01 10:00', author: 'System', changes: 'Attendance multiplier table updated' },
    { version: 'v1.0', date: '2026-01-15 08:00', author: 'Admin', changes: 'Initial configuration' },
  ];

  const tabs: { key: Tab; label: string }[] = [
    { key: 'kpi', label: tr ? 'KPI Tanimlari' : 'KPI Definitions' },
    { key: 'scale', label: tr ? 'Skala Ayarlari' : 'Scale Config' },
    { key: 'premium', label: tr ? 'Prim Skalasi' : 'Premium Scale' },
    { key: 'attendance', label: tr ? 'Devamsizlik Carpani' : 'Attendance Multiplier' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Settings</p>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'KPI & Skala Ayarlari' : 'KPI & Scale Configuration'}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowVersionModal(true)} className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors">
            <History className="w-3.5 h-3.5" />{tr ? 'Versiyon Gecmisi' : 'Version History'}
          </button>
          <button onClick={handleSave} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors">
            <Save className="w-3.5 h-3.5" />{tr ? 'Kaydet (v2.2)' : 'Save (v2.2)'}
          </button>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 flex items-center gap-2">
        <Settings className="w-4 h-4 flex-shrink-0" />
        {tr ? 'Her ayar degisikligi versiyonlanir. Mevcut versiyon: v2.1' : 'Every configuration change is versioned. Current version: v2.1'}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-colors ${activeTab === tab.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* KPI Definitions Tab */}
      {activeTab === 'kpi' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">{tr ? 'KPI Tanimlari' : 'KPI Definitions'}</h3>
            <button onClick={() => setShowAddKPIModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors">
              <Plus className="w-3 h-3" />{tr ? 'KPI Ekle' : 'Add KPI'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Code</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Name</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Weight (%)</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Active</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Team</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600 w-20">{tr ? 'Islem' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kpiList.map(k => (
                  <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-800">{k.code}</td>
                    <td className="px-4 py-3 text-slate-700">{k.name}</td>
                    <td className="px-4 py-3 text-center font-bold text-blue-700">{k.weight}%</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => setKpiList(kpiList.map(x => x.id === k.id ? {...x, active: !x.active} : x))} className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer transition-colors ${k.active ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                        {k.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-slate-600">{k.teamType}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setEditKPI({...k})} className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setDeleteTarget({ type: 'kpi', id: k.id, label: k.code })} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Scale Config Tab */}
      {activeTab === 'scale' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">{tr ? 'Skala Ayarlari' : 'Scale Configuration'}</h3>
            <button onClick={() => setShowAddScaleModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors">
              <Plus className="w-3 h-3" />{tr ? 'Skala Ekle' : 'Add Scale'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">KPI</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Min</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Max</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Score</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Description</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600 w-20">{tr ? 'Islem' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scaleList.map(s => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-800">{s.kpiCode}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{s.minValue}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{s.maxValue}</td>
                    <td className="px-4 py-3 text-center font-bold text-blue-700">{s.score}</td>
                    <td className="px-4 py-3 text-slate-600">{s.description}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setEditScale({...s})} className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setDeleteTarget({ type: 'scale', id: s.id, label: `${s.kpiCode} (${s.minValue}-${s.maxValue})` })} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Premium Scale Tab */}
      {activeTab === 'premium' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">{tr ? 'Prim Skalasi' : 'Premium Scale'}</h3>
            <button onClick={() => setShowAddPremiumModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors">
              <Plus className="w-3 h-3" />{tr ? 'Prim Bandi Ekle' : 'Add Premium Band'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Min Score</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Max Score</th>
                  <th className="text-right px-4 py-3 font-semibold text-slate-600">Premium (TL)</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Band</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600 w-20">{tr ? 'Islem' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {premiumList.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-center text-slate-600">{p.minScore}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{p.maxScore}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">{p.premiumAmount} TL</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{p.bandName}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setEditPremium({...p})} className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setDeleteTarget({ type: 'premium', id: p.id, label: p.bandName })} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Attendance Multiplier Tab */}
      {activeTab === 'attendance' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">{tr ? 'Devamsizlik Carpani' : 'Attendance Multiplier'}</h3>
            <button onClick={() => setShowAddAttendanceModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors">
              <Plus className="w-3 h-3" />{tr ? 'Carpan Ekle' : 'Add Multiplier'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Min Ratio (%)</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Max Ratio (%)</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600">Multiplier</th>
                  <th className="text-center px-4 py-3 font-semibold text-slate-600 w-20">{tr ? 'Islem' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceList.map(am => (
                  <tr key={am.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-center text-slate-600">{am.minRatio}%</td>
                    <td className="px-4 py-3 text-center text-slate-600">{am.maxRatio}%</td>
                    <td className="px-4 py-3 text-center font-bold text-blue-700">{am.multiplier.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setEditAttendance({...am})} className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setDeleteTarget({ type: 'attendance', id: am.id, label: `${am.minRatio}%-${am.maxRatio}%` })} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===== MODALS ===== */}

      {/* Add KPI Modal */}
      {showAddKPIModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni KPI Ekle' : 'Add New KPI'}</h3>
              <button onClick={() => setShowAddKPIModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'KPI Kodu' : 'KPI Code'}</label>
                <input type="text" value={newKPI.code} onChange={e => setNewKPI({...newKPI, code: e.target.value})} placeholder="e.g. AHT" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none font-mono uppercase" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'KPI Adi' : 'KPI Name'}</label>
                <input type="text" value={newKPI.name} onChange={e => setNewKPI({...newKPI, name: e.target.value})} placeholder={tr ? 'Ortalama Islem Suresi' : 'Average Handle Time'} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Agirlik (%)' : 'Weight (%)'}</label>
                  <input type="number" min="1" max="100" value={newKPI.weight} onChange={e => setNewKPI({...newKPI, weight: e.target.value})} placeholder="15" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Takim' : 'Team Type'}</label>
                  <select value={newKPI.teamType} onChange={e => setNewKPI({...newKPI, teamType: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
                    <option value="All">All</option>
                    <option value="Operation">Operation</option>
                    <option value="Sales">Sales</option>
                    <option value="Outbound">Outbound</option>
                    <option value="Customer Service">Customer Service</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowAddKPIModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleAddKPI} disabled={!newKPI.code || !newKPI.name || !newKPI.weight} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors disabled:opacity-40">
                <Plus className="w-4 h-4" />{tr ? 'Ekle' : 'Add KPI'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit KPI Modal */}
      {editKPI && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'KPI Duzenle' : 'Edit KPI'}: {editKPI.code}</h3>
              <button onClick={() => setEditKPI(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'KPI Kodu' : 'KPI Code'}</label>
                <input type="text" value={editKPI.code} onChange={e => setEditKPI({...editKPI, code: e.target.value.toUpperCase()})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none font-mono uppercase" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'KPI Adi' : 'KPI Name'}</label>
                <input type="text" value={editKPI.name} onChange={e => setEditKPI({...editKPI, name: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Agirlik (%)' : 'Weight (%)'}</label>
                  <input type="number" min="1" max="100" value={editKPI.weight} onChange={e => setEditKPI({...editKPI, weight: parseInt(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Takim' : 'Team Type'}</label>
                  <select value={editKPI.teamType} onChange={e => setEditKPI({...editKPI, teamType: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
                    <option value="All">All</option>
                    <option value="Operation">Operation</option>
                    <option value="Sales">Sales</option>
                    <option value="Outbound">Outbound</option>
                    <option value="Customer Service">Customer Service</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setEditKPI(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleEditKPI} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors">
                <CheckCircle2 className="w-4 h-4" />{tr ? 'Kaydet' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Scale Modal */}
      {showAddScaleModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni Skala Ekle' : 'Add New Scale'}</h3>
              <button onClick={() => setShowAddScaleModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'KPI Kodu' : 'KPI Code'}</label>
                <select value={newScale.kpiCode} onChange={e => setNewScale({...newScale, kpiCode: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
                  <option value="">{tr ? 'KPI Sec...' : 'Select KPI...'}</option>
                  {kpiList.map(k => <option key={k.id} value={k.code}>{k.code} - {k.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Min</label>
                  <input type="number" value={newScale.minValue} onChange={e => setNewScale({...newScale, minValue: e.target.value})} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Max</label>
                  <input type="number" value={newScale.maxValue} onChange={e => setNewScale({...newScale, maxValue: e.target.value})} placeholder="100" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Score</label>
                  <input type="number" step="0.5" value={newScale.score} onChange={e => setNewScale({...newScale, score: e.target.value})} placeholder="3" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Aciklama' : 'Description'}</label>
                <input type="text" value={newScale.description} onChange={e => setNewScale({...newScale, description: e.target.value})} placeholder={tr ? 'Band aciklamasi...' : 'Band description...'} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowAddScaleModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleAddScale} disabled={!newScale.kpiCode || !newScale.minValue || !newScale.maxValue || !newScale.score} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors disabled:opacity-40">
                <Plus className="w-4 h-4" />{tr ? 'Ekle' : 'Add Scale'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Scale Modal */}
      {editScale && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Skala Duzenle' : 'Edit Scale'}: {editScale.kpiCode}</h3>
              <button onClick={() => setEditScale(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'KPI Kodu' : 'KPI Code'}</label>
                <select value={editScale.kpiCode} onChange={e => setEditScale({...editScale, kpiCode: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
                  {kpiList.map(k => <option key={k.id} value={k.code}>{k.code} - {k.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Min</label>
                  <input type="number" value={editScale.minValue} onChange={e => setEditScale({...editScale, minValue: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Max</label>
                  <input type="number" value={editScale.maxValue} onChange={e => setEditScale({...editScale, maxValue: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Score</label>
                  <input type="number" step="0.5" value={editScale.score} onChange={e => setEditScale({...editScale, score: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Aciklama' : 'Description'}</label>
                <input type="text" value={editScale.description} onChange={e => setEditScale({...editScale, description: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setEditScale(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleEditScale} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors">
                <CheckCircle2 className="w-4 h-4" />{tr ? 'Kaydet' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Premium Modal */}
      {showAddPremiumModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni Prim Bandi Ekle' : 'Add Premium Band'}</h3>
              <button onClick={() => setShowAddPremiumModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Band Adi' : 'Band Name'}</label>
                <input type="text" value={newPremium.bandName} onChange={e => setNewPremium({...newPremium, bandName: e.target.value})} placeholder={tr ? 'ornek: Gold' : 'e.g. Gold'} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Min Score</label>
                  <input type="number" step="0.01" value={newPremium.minScore} onChange={e => setNewPremium({...newPremium, minScore: e.target.value})} placeholder="3.00" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Max Score</label>
                  <input type="number" step="0.01" value={newPremium.maxScore} onChange={e => setNewPremium({...newPremium, maxScore: e.target.value})} placeholder="4.00" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Prim Tutari (TL)' : 'Premium Amount (TL)'}</label>
                <input type="number" value={newPremium.premiumAmount} onChange={e => setNewPremium({...newPremium, premiumAmount: e.target.value})} placeholder="200" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowAddPremiumModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleAddPremium} disabled={!newPremium.minScore || !newPremium.maxScore || !newPremium.premiumAmount || !newPremium.bandName} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors disabled:opacity-40">
                <Plus className="w-4 h-4" />{tr ? 'Ekle' : 'Add Band'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Premium Modal */}
      {editPremium && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Prim Bandi Duzenle' : 'Edit Premium Band'}: {editPremium.bandName}</h3>
              <button onClick={() => setEditPremium(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Band Adi' : 'Band Name'}</label>
                <input type="text" value={editPremium.bandName} onChange={e => setEditPremium({...editPremium, bandName: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Min Score</label>
                  <input type="number" step="0.01" value={editPremium.minScore} onChange={e => setEditPremium({...editPremium, minScore: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Max Score</label>
                  <input type="number" step="0.01" value={editPremium.maxScore} onChange={e => setEditPremium({...editPremium, maxScore: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Prim Tutari (TL)' : 'Premium Amount (TL)'}</label>
                <input type="number" value={editPremium.premiumAmount} onChange={e => setEditPremium({...editPremium, premiumAmount: parseInt(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setEditPremium(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleEditPremium} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors">
                <CheckCircle2 className="w-4 h-4" />{tr ? 'Kaydet' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Attendance Modal */}
      {showAddAttendanceModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Yeni Carpan Ekle' : 'Add Attendance Multiplier'}</h3>
              <button onClick={() => setShowAddAttendanceModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Min Oran (%)' : 'Min Ratio (%)'}</label>
                  <input type="number" value={newAttendance.minRatio} onChange={e => setNewAttendance({...newAttendance, minRatio: e.target.value})} placeholder="90" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Max Oran (%)' : 'Max Ratio (%)'}</label>
                  <input type="number" value={newAttendance.maxRatio} onChange={e => setNewAttendance({...newAttendance, maxRatio: e.target.value})} placeholder="100" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Carpan Degeri' : 'Multiplier Value'}</label>
                <input type="number" step="0.01" min="0" max="1.5" value={newAttendance.multiplier} onChange={e => setNewAttendance({...newAttendance, multiplier: e.target.value})} placeholder="1.00" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-[11px] text-slate-500">{tr ? 'Carpan degeri 0.00 ile 1.50 arasinda olmalidir. 1.00 = tam prim, 0.80 = %20 kesinti' : 'Multiplier should be between 0.00 and 1.50. 1.00 = full premium, 0.80 = 20% deduction'}</p>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowAddAttendanceModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleAddAttendance} disabled={!newAttendance.minRatio || !newAttendance.maxRatio || !newAttendance.multiplier} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors disabled:opacity-40">
                <Plus className="w-4 h-4" />{tr ? 'Ekle' : 'Add Multiplier'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Attendance Modal */}
      {editAttendance && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Carpan Duzenle' : 'Edit Multiplier'}: {editAttendance.minRatio}%-{editAttendance.maxRatio}%</h3>
              <button onClick={() => setEditAttendance(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Min Oran (%)' : 'Min Ratio (%)'}</label>
                  <input type="number" value={editAttendance.minRatio} onChange={e => setEditAttendance({...editAttendance, minRatio: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Max Oran (%)' : 'Max Ratio (%)'}</label>
                  <input type="number" value={editAttendance.maxRatio} onChange={e => setEditAttendance({...editAttendance, maxRatio: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Carpan Degeri' : 'Multiplier Value'}</label>
                <input type="number" step="0.01" min="0" max="1.5" value={editAttendance.multiplier} onChange={e => setEditAttendance({...editAttendance, multiplier: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-[11px] text-slate-500">{tr ? 'Carpan degeri 0.00 ile 1.50 arasinda olmalidir.' : 'Multiplier should be between 0.00 and 1.50.'}</p>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setEditAttendance(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleEditAttendance} className="px-5 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors">
                <CheckCircle2 className="w-4 h-4" />{tr ? 'Kaydet' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Silme Onayi' : 'Confirm Delete'}</h3>
              <button onClick={() => setDeleteTarget(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <p className="text-sm text-slate-700 text-center">
                {tr ? (
                  <><span className="font-bold">{deleteTarget.label}</span> kaydini silmek istediginizden emin misiniz? Bu islem geri alinamaz.</>
                ) : (
                  <>Are you sure you want to delete <span className="font-bold">{deleteTarget.label}</span>? This action cannot be undone.</>
                )}
              </p>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={handleDelete} className="px-5 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-2 transition-colors">
                <Trash2 className="w-4 h-4" />{tr ? 'Sil' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {showVersionModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{tr ? 'Versiyon Gecmisi' : 'Version History'}</h3>
              <button onClick={() => setShowVersionModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                {versions.map((v, i) => (
                  <div key={v.version} className={`border rounded-xl p-4 transition-colors ${i === 0 ? 'border-blue-200 bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-800 font-mono">{v.version}</span>
                        {i === 0 && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-[9px] font-bold rounded">CURRENT</span>}
                      </div>
                      <span className="text-xs text-slate-500">{v.date}</span>
                    </div>
                    <p className="text-xs text-slate-600">{v.changes}</p>
                    <p className="text-[10px] text-slate-400 mt-1">{tr ? 'Degistiren' : 'By'}: {v.author}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end">
              <button onClick={() => setShowVersionModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Kapat' : 'Close'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Save Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="p-8 flex flex-col items-center">
              {saving && (
                <>
                  <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
                  <p className="text-sm font-medium text-slate-700">{tr ? 'Ayarlar kaydediliyor...' : 'Saving configuration...'}</p>
                </>
              )}
              {saved && (
                <>
                  <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-900">{tr ? 'Kaydedildi' : 'Saved'}</h4>
                  <p className="text-sm text-slate-500 mt-1">{tr ? 'Konfigrasyon v2.2 olarak kaydedildi.' : 'Configuration saved as v2.2.'}</p>
                </>
              )}
            </div>
            {saved && (
              <div className="p-6 border-t border-slate-100 flex justify-end">
                <button onClick={() => setShowSaveModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium">{tr ? 'Kapat' : 'Close'}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}