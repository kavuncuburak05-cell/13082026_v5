import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { CheckCircle2, XCircle, MessageSquare, Eye, Send, Download, Bell, Brain, X } from 'lucide-react';
import { mockAgentScorecards } from './mockData';

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  approved: { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Approved' },
  waiting_approval: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Waiting' },
  data_issue: { bg: 'bg-red-100', text: 'text-red-700', label: 'Data Issue' },
  draft: { bg: 'bg-slate-100', text: 'text-slate-600', label: 'Draft' },
  rejected: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Rejected' },
};

export default function ApprovalCenter() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showApproveModal, setShowApproveModal] = useState<string | null>(null);
  const [showRejectModal, setShowRejectModal] = useState<string | null>(null);
  const [comment, setComment] = useState('');

  const pendingItems = mockAgentScorecards.filter(a => a.status === 'waiting_approval' || a.status === 'data_issue');
  const allItems = mockAgentScorecards;

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const approveAgent = showApproveModal ? allItems.find(a => a.id === showApproveModal) : null;
  const rejectAgent = showRejectModal ? allItems.find(a => a.id === showRejectModal) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs text-slate-500 mb-1">SaForce CRM / Performance & Incentive / Approval</p>
          <h1 className="text-2xl font-bold text-slate-900">{tr ? 'Onay Merkezi' : 'Approval Center'}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button disabled={selectedIds.length === 0} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40 transition-colors">
            <CheckCircle2 className="w-3.5 h-3.5" />{tr ? 'Secilenleri Onayla' : 'Approve Selected'}
          </button>
          <button className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors">
            <Download className="w-3.5 h-3.5" />{tr ? 'Disari Aktar' : 'Export'}
          </button>
          <button className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors">
            <Bell className="w-3.5 h-3.5" />{tr ? 'Bildirim Gonder' : 'Notify'}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-4 py-3 w-8">
                  <input type="checkbox" className="rounded border-slate-300" onChange={e => {
                    if (e.target.checked) setSelectedIds(allItems.map(a => a.id));
                    else setSelectedIds([]);
                  }} />
                </th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Agent</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Team</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Score</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">Premium</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">{tr ? 'Veri Kalitesi' : 'Data Quality'}</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">AI Summary</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600">Status</th>
                <th className="px-4 py-3 text-center font-semibold text-slate-600">{tr ? 'Islemler' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allItems.map(a => {
                const st = statusColors[a.status];
                return (
                  <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <input type="checkbox" checked={selectedIds.includes(a.id)} onChange={() => toggleSelect(a.id)} className="rounded border-slate-300" />
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{a.agent.name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.agent.team}</td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">{a.finalScore.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-800">{a.finalPremium} TL</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${a.dataQuality === 'complete' ? 'bg-emerald-100 text-emerald-700' : a.dataQuality === 'partial' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                        {a.dataQuality}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-[200px] truncate">{a.aiSummary}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.bg} ${st.text}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setShowApproveModal(a.id)} className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600 transition-colors" title="Approve">
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => setShowRejectModal(a.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition-colors" title="Reject">
                          <XCircle className="w-4 h-4" />
                        </button>
                        <button className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors" title="View">
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approve Modal */}
      {showApproveModal && approveAgent && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">{tr ? 'Onay' : 'Approve Premium'}</h3>
                <button onClick={() => { setShowApproveModal(null); setComment(''); }} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 rounded-xl p-4 grid grid-cols-2 gap-3">
                <div><p className="text-xs text-slate-500">Agent</p><p className="text-sm font-bold text-slate-800">{approveAgent.agent.name}</p></div>
                <div><p className="text-xs text-slate-500">Score</p><p className="text-sm font-bold text-slate-800">{approveAgent.finalScore.toFixed(2)}</p></div>
                <div><p className="text-xs text-slate-500">Premium</p><p className="text-sm font-bold text-emerald-700">{approveAgent.finalPremium} TL</p></div>
                <div><p className="text-xs text-slate-500">Band</p><p className="text-sm font-bold text-slate-800">{approveAgent.performanceBand}</p></div>
              </div>
              <div className="flex items-start gap-2 bg-blue-50 rounded-lg p-3">
                <Brain className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-blue-700">{approveAgent.aiSummary}</p>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Yorum' : 'Comment'}</label>
                <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm resize-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" placeholder={tr ? 'Opsiyonel yorum...' : 'Optional comment...'} />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => { setShowApproveModal(null); setComment(''); }} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={() => { setShowApproveModal(null); setComment(''); }} className="px-4 py-2 text-sm font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />{tr ? 'Onayla' : 'Confirm Approval'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && rejectAgent && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">{tr ? 'Reddet' : 'Reject Premium'}</h3>
                <button onClick={() => { setShowRejectModal(null); setComment(''); }} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 rounded-xl p-4">
                <p className="text-sm font-bold text-slate-800">{rejectAgent.agent.name}</p>
                <p className="text-xs text-slate-500 mt-1">Score: {rejectAgent.finalScore.toFixed(2)} | Premium: {rejectAgent.finalPremium} TL</p>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Red Nedeni' : 'Rejection Reason'}</label>
                <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none">
                  <option>{tr ? 'Veri eksik/hatali' : 'Missing/incorrect data'}</option>
                  <option>{tr ? 'Hesaplama hatasi' : 'Calculation error'}</option>
                  <option>{tr ? 'Onay yetkisi disinda' : 'Outside approval authority'}</option>
                  <option>{tr ? 'Diger' : 'Other'}</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 block">{tr ? 'Aciklama' : 'Comment'}</label>
                <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm resize-none focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none" />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => { setShowRejectModal(null); setComment(''); }} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">{tr ? 'Iptal' : 'Cancel'}</button>
              <button onClick={() => { setShowRejectModal(null); setComment(''); }} className="px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-1.5">
                <Send className="w-4 h-4" />{tr ? 'Reddet & Veri Ekibine Gonder' : 'Reject & Send Back'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
