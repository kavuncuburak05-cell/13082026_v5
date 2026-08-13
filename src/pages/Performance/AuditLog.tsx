import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { FileText, Search, Filter, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { mockAuditLog } from './mockData';

const actionTypeColors: Record<string, string> = {
  'Data Imported': 'bg-blue-100 text-blue-700',
  'Validation Completed': 'bg-amber-100 text-amber-700',
  'Calculation Run': 'bg-cyan-100 text-cyan-700',
  'Premium Approved': 'bg-emerald-100 text-emerald-700',
  'Premium Rejected': 'bg-red-100 text-red-700',
  'KPI Scale Updated': 'bg-slate-100 text-slate-700',
  'Period Locked': 'bg-orange-100 text-orange-700',
};

export default function AuditLog() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');

  const filteredLogs = mockAuditLog.filter(log => {
    const matchesSearch = searchTerm === '' ||
      log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entity.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || log.actionType === filterType;
    return matchesSearch && matchesType;
  });

  const actionTypes = [...new Set(mockAuditLog.map(l => l.actionType))];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Audit Log</p>
        <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Denetim Kayitlari' : 'Audit Log'}</h1>
        <p className="text-sm text-slate-500 mt-1">{tr ? '"Bu prim nasil hesaplandi?" sorusuna cevap verir' : 'Answers "How was this premium calculated?"'}</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder={tr ? 'Kullanici, varlik veya aciklama ara...' : 'Search by user, entity, or description...'}
            className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white">
          <option value="all">{tr ? 'Tum Islemler' : 'All Actions'}</option>
          {actionTypes.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      {/* Audit Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Tarih' : 'Date'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Kullanici' : 'User'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Islem Tipi' : 'Action Type'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Varlik' : 'Entity'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Eski' : 'Old'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Yeni' : 'New'}</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Durum' : 'Status'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">{tr ? 'Kaynak' : 'Source'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{log.date}</td>
                  <td className="px-4 py-3 text-slate-700 font-medium">{log.user}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${actionTypeColors[log.actionType] || 'bg-slate-100 text-slate-600'}`}>
                      {log.actionType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700 font-medium">{log.entity}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{log.oldValue}</td>
                  <td className="px-4 py-3 text-slate-700 text-xs font-medium">{log.newValue}</td>
                  <td className="px-4 py-3 text-center">
                    {log.status === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />}
                    {log.status === 'failed' && <XCircle className="w-4 h-4 text-red-500 mx-auto" />}
                    {log.status === 'pending' && <Clock className="w-4 h-4 text-amber-500 mx-auto" />}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{log.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredLogs.length === 0 && (
          <div className="p-12 text-center">
            <FileText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">{tr ? 'Kayit bulunamadi' : 'No records found'}</p>
          </div>
        )}
      </div>

      {/* Description tooltip area */}
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
        <h4 className="text-xs font-bold text-slate-600 mb-2">{tr ? 'Son Islem Detayi' : 'Latest Entry Detail'}</h4>
        <p className="text-sm text-slate-700">{mockAuditLog[0]?.description}</p>
      </div>
    </div>
  );
}
